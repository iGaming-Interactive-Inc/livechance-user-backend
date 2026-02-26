import { plus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import Logger from '../../libs/logger'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

/**
 * Streamer deselects the casino game. Refunds any pending viewer bets,
 * deactivates all sessions, and clears the casino game from metadata.
 *
 * @export
 * @class BetBehindDeselectCasinoGameService
 * @extends {ServiceBase}
 */
export default class BetBehindDeselectCasinoGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        LiveStreamMetadata: LiveStreamModel,
        BetBehindSession: BetBehindSessionModel,
        BetBehindBet: BetBehindBetModel,
        BetBehindRound: BetBehindRoundModel,
        Wallet: WalletModel
      },
      auth: { id: streamerId },
      sequelizeTransaction
    } = this.context

    const { meetingId } = this.args

    const liveStream = await LiveStreamModel.findOne({
      where: {
        userId: streamerId,
        meetingId,
        isLiveStreamActive: true
      },
      transaction: sequelizeTransaction
    })

    if (!liveStream) {
      return this.addError('NoActiveLiveStreamErrorType', 'No active live stream found')
    }

    // Refund any pending bets from unresolved rounds
    const pendingRounds = await BetBehindRoundModel.findAll({
      where: {
        streamerId,
        meetingId,
        status: 'pending'
      },
      transaction: sequelizeTransaction
    })

    for (const round of pendingRounds) {
      const pendingBets = await BetBehindBetModel.findAll({
        where: { roundId: round.id, status: 'pending' },
        transaction: sequelizeTransaction
      })

      for (const bet of pendingBets) {
        try {
          const viewerWallet = await WalletModel.findOne({
            where: { ownerId: bet.userId, primary: true },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
            transaction: sequelizeTransaction
          })

          if (viewerWallet) {
            const refundedBalance = plus(parseFloat(viewerWallet.amount), parseFloat(bet.betAmount))
            await viewerWallet.update({ amount: refundedBalance }, { transaction: sequelizeTransaction })

            const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
            await UpdateWalletSourceBalancesService.execute({
              userId: bet.userId,
              userWalletId: viewerWallet.id,
              changeAmount: parseFloat(bet.betAmount),
              changeType: 'win' // refund acts like a win (credits wallet)
            }, this.context)

            WalletEmitter.emitUserWalletBalance(viewerWallet?.toJSON(), bet.userId)
          }

          await bet.update({ status: 'refunded' }, { transaction: sequelizeTransaction })
        } catch (err) {
          Logger.error('BetBehind: Error refunding bet on deselect', { userId: bet.userId, error: err.message })
        }
      }

      await round.update({ status: 'failed' }, { transaction: sequelizeTransaction })
    }

    // Deactivate all sessions
    await BetBehindSessionModel.update(
      { isActive: false },
      {
        where: { streamerId, meetingId, isActive: true },
        transaction: sequelizeTransaction
      }
    )

    // Clear casino game from metadata
    await liveStream.update({
      activeCasinoGameCode: null,
      activeCasinoProvider: null,
      isScreenSharing: false
    }, { transaction: sequelizeTransaction })

    BetBehindEmitter.emitGameDeselected(meetingId, { streamerId })

    return { message: 'Casino game deselected, pending bets refunded' }
  }
}
