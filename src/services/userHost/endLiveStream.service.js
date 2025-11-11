import { DEFAULT_GAME_ID, STREAM_COMMISSIONS, TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { plus } from 'number-precision'
import { Op } from 'sequelize'

export default class EndLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        LiveStreamMetadata: LiveStreamMetadataModel,
        AtomicRouletteBet: BetModel,
        Transaction: TransactionModel,
        Wallet: WalletModel
      },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context

    // 🔹 1. Fetch active stream and user
    const userDetails = await UserModel.findOne({
      where: { id: userId, isLiveStreamingActive: true },
      include: {
        model: LiveStreamMetadataModel,
        where: { isLiveStreamActive: true },
        as: 'liveStreams'
      },
      transaction: sequelizeTransaction
    })

    if (!userDetails) return this.addError('userNotFoundErrorType')

    const liveStream = userDetails?.liveStreams?.[0]
    if (!liveStream) return this.addError('ActiveLiveStreamNotFoundErrorType')

    const meetingId = liveStream.meetingId

    // 🔹 2. Calculate total plays (sum of bets per currency)
    // ✅ Exclude bets placed by the host themselves
    const bets = await BetModel.findAll({
      where: {
        meetingId,
        userId: { [Op.ne]: userId }
      },
      attributes: ['betAmount', 'currencyId'],
      transaction: sequelizeTransaction
    })

    if (!bets.length) {
      await this._endStream(liveStream, userDetails, sequelizeTransaction)
      return { message: 'Meeting ended - no bets placed, no compensation.' }
    }

    // Group totals by currency
    const totals = bets.reduce((acc, bet) => {
      acc[bet.currencyId] = (acc[bet.currencyId] || 0) + Number(bet.betAmount)
      return acc
    }, {})

    const liveCashTotal = totals[1] || 0
    const blueChipTotal = totals[2] || 0

    const liveCashComp = liveCashTotal * STREAM_COMMISSIONS.TOTAL_PLAY
    const blueChipComp = blueChipTotal * STREAM_COMMISSIONS.TOTAL_PLAY

    const transactions = []

    // 🔹 3. Handle wallet updates & transaction creation
    await this._handleWalletCredit({
      userId,
      amount: liveCashComp,
      currencyId: 1,
      WalletModel,
      TransactionModel,
      sequelizeTransaction,
      gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
      meetingId,
      description: `Total LiveCash player ${liveCashTotal} and Host compensation (${STREAM_COMMISSIONS.TOTAL_PLAY * 100}%) from total play - LiveCash`,
      transactions
    })

    await this._handleWalletCredit({
      userId,
      amount: blueChipComp,
      currencyId: 2,
      WalletModel,
      TransactionModel,
      sequelizeTransaction,
      gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
      meetingId,
      description: `Total BlueChip player ${blueChipTotal} and Host compensation (${STREAM_COMMISSIONS.TOTAL_PLAY * 100}%) from total play - BlueChips`,
      transactions
    })

    // 🔹 4. End the stream
    await this._endStream(liveStream, userDetails, sequelizeTransaction)

    // 🔹 5. Emit socket event for end of stream
    AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({
      meetingId,
      message: 'Stream ended - host compensated successfully'
    })

    return {
      message: 'Meeting ended and host compensated successfully',
      data: {
        meetingId,
        totalCompensations: { liveCashComp, blueChipComp }
      }
    }
  }

  // 🔸 Helper: End stream properly
  async _endStream (liveStream, userDetails, transaction) {
    userDetails.isLiveStreamingActive = false
    await userDetails.save({ transaction })

    await liveStream.update(
      { isLiveStreamActive: false, updatedAt: new Date(), endTime: new Date() },
      { transaction }
    )
  }

  // 🔸 Helper: Handle wallet crediting + transaction + emitter
  async _handleWalletCredit ({
    userId,
    amount,
    currencyId,
    WalletModel,
    TransactionModel,
    sequelizeTransaction,
    gameId,
    meetingId,
    description,
    transactions
  }) {
    if (!amount || amount <= 0) return

    // Step 1️⃣ - Find wallet
    const wallet = await WalletModel.findOne({
      where: { ownerId: userId, currencyId },
      transaction: sequelizeTransaction
    })

    if (!wallet) {
      return { message: 'Wallet not found' }
    }

    // Step 2️⃣ - Update balance
    wallet.amount = plus(wallet.amount, amount)
    await wallet.save({ transaction: sequelizeTransaction })

    // Step 3️⃣ - Create transaction entry
    const transactionData = {
      actioneeType: USER_TYPES.USER,
      actioneeId: userId,
      targetWalletId: wallet.id,
      amount,
      currencyId,
      status: 'success',
      gameId,
      meetingId,
      transactionType: TRANSACTION_TYPES.HOST_COMPENSATION,
      comments: description
    }

    transactions.push(transactionData)
    await TransactionModel.create(transactionData, { transaction: sequelizeTransaction })

    // Step 4️⃣ - Emit wallet balance to frontend
    WalletEmitter.emitUserWalletBalance(wallet.toJSON(), wallet.ownerId)
  }
}
