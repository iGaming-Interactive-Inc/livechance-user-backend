import { Op } from 'sequelize'
import { plus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import CreateStreamerReferralCommissionService from './createStreamerReferralCommission.service'
import {
  DEFAULT_GAME_ID,
  STREAM_COMMISSIONS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  PAYMENT_METHODS,
  SOURCE_TYPES
} from '../../libs/constants'

export default class EndLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        LiveStreamMetadata: LiveStreamMetadataModel,
        AtomicRouletteBet: BetModel,
        Wallet: WalletModel,
        PaymentTransaction: PaymentTransactionModel
      },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context

    // 1️⃣ Fetch host and active stream
    const userDetails = await UserModel.findOne({
      where: { id: userId, isLiveStreamingActive: true },
      include: {
        model: LiveStreamMetadataModel,
        where: { isLiveStreamActive: true },
        as: 'liveStreams'
      },
      transaction: sequelizeTransaction
    })
    // console.log('✌️userDetails --->', userDetails)
    if (!userDetails) return this.addError('UserNotFoundErrorType')

    const liveStream = userDetails?.liveStreams?.[0]
    if (!liveStream) return this.addError('ActiveLiveStreamNotFoundErrorType')

    const isCreatorMode = liveStream?.moreDetails?.isCreatorMode || false
    const meetingId = liveStream.meetingId

    // 2️⃣ Calculate total plays (excluding host)
    const bets = await BetModel.findAll({
      where: {
        meetingId,
        userId: { [Op.ne]: userId } // exclude host’s own bets
      },
      attributes: ['betAmount', 'currencyId'],
      transaction: sequelizeTransaction
    })
    console.log('✌️bets --->', bets)

    if (!bets.length) {
      await this.endStream(liveStream, userDetails, sequelizeTransaction)
      return { message: 'Meeting ended - no bets placed, no compensation.' }
    }

    const totals = bets.reduce((acc, bet) => {
      acc[bet.currencyId] = (acc[bet.currencyId] || 0) + Number(bet.betAmount)
      return acc
    }, {})
    console.log('✌️totals --->', totals)

    const liveCashTotal = totals[1] || 0
    const blueChipTotal = totals[2] || 0

    const liveCashComp = Math.round(liveCashTotal * STREAM_COMMISSIONS.TOTAL_PLAY * 100) / 100
    const blueChipComp = Math.round(blueChipTotal * STREAM_COMMISSIONS.TOTAL_PLAY * 100) / 100


    if (!isCreatorMode) {
      // 3️⃣ Handle wallet updates + PaymentTransaction creation
      await this.handleWalletCredit({
        userId,
        amount: liveCashComp,
        currencyId: 1,
        WalletModel,
        PaymentTransactionModel,
        sequelizeTransaction,
        meetingId,
        description: `Total LiveCash played ${liveCashTotal} and Host compensation (${STREAM_COMMISSIONS.TOTAL_PLAY * 100}%) from total play - LiveCash`
      })

      await this.handleWalletCredit({
        userId,
        amount: blueChipComp,
        currencyId: 2,
        WalletModel,
        PaymentTransactionModel,
        sequelizeTransaction,
        meetingId,
        description: `Total BlueChip played ${blueChipTotal} and Host compensation (${STREAM_COMMISSIONS.TOTAL_PLAY * 100}%) from total play - BlueChips`
      })

      // 3.5️⃣ Distribute streaming referral commissions (3-tier system)
      // Process LiveCash referral commissions
      if (liveCashComp > 0) {
        await CreateStreamerReferralCommissionService.run(
          {
            streamerId: userId,
            compensationAmount: liveCashComp,
            currencyId: 1,
            meetingId
          },
          this.context
        )
      }

      // Process BlueChip referral commissions
      if (blueChipComp > 0) {
        await CreateStreamerReferralCommissionService.run(
          {
            streamerId: userId,
            compensationAmount: blueChipComp,
            currencyId: 2,
            meetingId
          },
          this.context
        )
      }
    }


    // 4️⃣ End stream
    await this.endStream(liveStream, userDetails, sequelizeTransaction)

    // 5️⃣ Emit socket event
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
  async endStream (liveStream, userDetails, transaction) {
    userDetails.isLiveStreamingActive = false
    await userDetails.save({ transaction })

    await liveStream.update(
      { isLiveStreamActive: false, updatedAt: new Date(), endTime: new Date() },
      { transaction }
    )
  }

  // 🔸 Helper: Wallet credit + PaymentTransaction creation
  async handleWalletCredit ({
    userId,
    amount,
    currencyId,
    WalletModel,
    PaymentTransactionModel,
    sequelizeTransaction,
    meetingId,
    description
  }) {
    if (!amount || amount <= 0) return

    const wallet = await WalletModel.findOne({
      where: { ownerId: userId, currencyId },
      transaction: sequelizeTransaction
    })
    if (!wallet) return this.addError('WalletNotFoundErrorType')

    // Update wallet balance
    wallet.amount = plus(wallet.amount, amount)
    await wallet.save({ transaction: sequelizeTransaction })

    // Create payment transaction
    await PaymentTransactionModel.create(
      {
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount,
        status: TRANSACTION_STATUS.PAID,
        transactionType: TRANSACTION_TYPES.HOST_COMPENSATION,
        targetWalletId: wallet.walletId,
        currencyId,
        paymentMethod: PAYMENT_METHODS.SYSTEM,
        isSuccess: true,
        moreDetails: {
          sourceType: SOURCE_TYPES.HOST_COMPENSATION,
          meetingId,
          gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
          commissionRate: STREAM_COMMISSIONS.TOTAL_PLAY
        },
        comments: description
      },
      { transaction: sequelizeTransaction }
    )

    // Emit updated wallet balance
    WalletEmitter.emitUserWalletBalance(wallet.toJSON(), wallet.ownerId)
  }
}
