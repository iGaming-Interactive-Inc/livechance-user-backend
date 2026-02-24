import { plus } from 'number-precision'
import { Op } from 'sequelize'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'
import CreateStreamerReferralCommissionService from './createStreamerReferralCommission.service'
import {
  DEFAULT_GAME_ID,
  PAYMENT_METHODS,
  SOURCE_TYPES,
  STREAM_COMMISSIONS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES
} from '../../libs/constants'
import Logger from '../../libs/logger'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import StopContentModerationService from '../contentModeration/stopContentModeration.service'

export default class EndLiveStreamService extends ServiceBase {
  async run() {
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


    if (!bets.length) {
      await this.endStream(liveStream, userDetails, sequelizeTransaction)
      return { message: 'Meeting ended - no bets placed, no compensation.' }
    }

    const totals = bets.reduce((acc, bet) => {
      acc[bet.currencyId] = (acc[bet.currencyId] || 0) + Number(bet.betAmount)
      return acc
    }, {})

    const liveCashTotal = totals[1] || 0
    const blueChipTotal = totals[2] || 0

    const liveCashComp = Math.round(liveCashTotal * STREAM_COMMISSIONS.TOTAL_PLAY * 100) / 100
    const blueChipComp = Math.round(blueChipTotal * STREAM_COMMISSIONS.TOTAL_PLAY * 100) / 100

    // 3️⃣ Handle wallet updates + PaymentTransaction creation
    // Host compensation goes to USD wallet (currencyId: 3) instead of SC wallet
    await this.handleWalletCredit({
      userId,
      amount: liveCashComp,
      currencyId: 3,
      WalletModel,
      PaymentTransactionModel,
      sequelizeTransaction,
      meetingId,
      description: `Host compensation (${STREAM_COMMISSIONS.TOTAL_PLAY * 100}%) - credited to USD wallet`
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

    if (!isCreatorMode) {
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

    return {
      message: 'Meeting ended and host compensated successfully',
      data: {
        meetingId,
        totalCompensations: { liveCashComp, blueChipComp }
      }
    }
  }

  // 🔸 Helper: End stream properly
  async endStream(liveStream, userDetails, transaction) {
    try {
      userDetails.isLiveStreamingActive = false
      await userDetails.save({ transaction })
      await liveStream.update(
        {
          isLiveStreamActive: false,
          activeGameId: null,
          updatedAt: new Date(),
          endTime: new Date(),
          moreDetails: {
            ...(liveStream.moreDetails || {}),
            streamEndedBy: 'user'
          }
        },
        { transaction }
      )
      // 🎯 Stop content moderation for stream
      const taskId = liveStream.zegoModerationTaskId
      if (taskId) {
        try {
          Logger.info('📡 Stopping content moderation for stream', { taskId, meetingId: liveStream.meetingId })

          const moderationResult = await StopContentModerationService.run(
            { taskId, meetingId: liveStream.meetingId },
            { ...this.context, sequelizeTransaction: transaction }
          )

          if (!moderationResult.errors || moderationResult.errors.length === 0) {
            Logger.info('✅ Content moderation stopped', {
              taskId,
              meetingId: liveStream.meetingId
            })
          } else {
            Logger.warn('⚠️ Content moderation stop failed (stream still ended)', {
              errors: moderationResult.errors,
              taskId,
              meetingId: liveStream.meetingId
            })
          }
        } catch (error) {
          Logger.error('❌ Error during moderation shutdown', {
            error: error.message,
            taskId,
            meetingId: liveStream.meetingId
          })
          // Don't fail stream end if moderation stop fails
        }
      }
    } catch (error) {
      Logger.info('Error in ending stream', { exception: error })
    } finally {
      // 5️⃣ Emit socket event
      AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({
        meetingId: liveStream.meetingId,
        message: 'Stream ended - host compensated successfully'
      })
    }
  }

  // 🔸 Helper: Wallet credit + PaymentTransaction creation
  async handleWalletCredit({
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
        targetWalletId: wallet.id,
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
