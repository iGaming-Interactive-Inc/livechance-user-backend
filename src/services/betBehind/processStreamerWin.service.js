import { divide, times, plus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import Logger from '../../libs/logger'
import { sequelize } from '../../db/models'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

/**
 * Process Streamer Win — Core Bet-Behind Service
 *
 * Fires when Tequity wallet callback detects a deposit (win) with roundFinished
 * from a streamer. Computes the multiplier and credits all viewers who bet on
 * that round.
 *
 * multiplier = winAmount / streamerBetAmount
 * viewerWin = viewerBetAmount × multiplier
 *
 * Called fire-and-forget from tequityTransaction.service.js afterCommit hook.
 * Creates its own transaction since the parent transaction is already committed.
 *
 * @export
 * @class ProcessStreamerWinService
 * @extends {ServiceBase}
 */
export default class ProcessStreamerWinService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        BetBehindRound: BetBehindRoundModel,
        BetBehindBet: BetBehindBetModel,
        Wallet: WalletModel
      }
    } = this.context

    const { streamerId, meetingId, winAmount, providerRoundId, provider } = this.args

    // Find the pending round (no transaction needed for read)
    const round = await BetBehindRoundModel.findOne({
      where: {
        streamerId,
        providerRoundId,
        provider,
        status: 'pending'
      }
    })

    if (!round) {
      Logger.info('BetBehind: No pending round found for win callback', { providerRoundId, provider })
      return { skipped: true }
    }

    // Compute multiplier
    const streamerBet = parseFloat(round.streamerBetAmount)
    const streamerWin = parseFloat(winAmount)
    const multiplier = streamerBet > 0 ? divide(streamerWin, streamerBet) : 0

    // Run all wallet mutations inside a fresh transaction
    const results = await sequelize.transaction(async (t) => {
      // Update round with results
      await round.update({
        streamerWinAmount: streamerWin,
        multiplier,
        status: 'resolved'
      }, { transaction: t })

      // Fetch all pending bets for this round
      const pendingBets = await BetBehindBetModel.findAll({
        where: {
          roundId: round.id,
          status: 'pending'
        },
        transaction: t
      })

      const betResults = []

      for (const bet of pendingBets) {
        const viewerBetAmount = parseFloat(bet.betAmount)

        if (multiplier > 0) {
          // Viewer wins: credit wallet
          const viewerWin = times(viewerBetAmount, multiplier)

          const viewerWallet = await WalletModel.findOne({
            where: { ownerId: bet.userId, primary: true },
            lock: t.LOCK.UPDATE,
            transaction: t
          })

          if (viewerWallet) {
            const newBalance = plus(parseFloat(viewerWallet.amount), viewerWin)
            await viewerWallet.update({ amount: newBalance }, { transaction: t })
            WalletEmitter.emitUserWalletBalance({ ...viewerWallet.toJSON(), amount: newBalance }, bet.userId)
          }

          await bet.update({
            winAmount: viewerWin,
            status: 'won'
          }, { transaction: t })

          betResults.push({ userId: bet.userId, betAmount: viewerBetAmount, winAmount: viewerWin, status: 'won' })
        } else {
          // Viewer loses: money already debited, just mark as lost
          await bet.update({
            winAmount: 0,
            status: 'lost'
          }, { transaction: t })

          betResults.push({ userId: bet.userId, betAmount: viewerBetAmount, winAmount: 0, status: 'lost' })
        }
      }

      return betResults
    })

    // Broadcast round resolved to all viewers (after commit)
    BetBehindEmitter.emitRoundResolved(meetingId, {
      roundId: round.id,
      multiplier,
      streamerBetAmount: streamerBet,
      streamerWinAmount: streamerWin,
      results
    })

    return { roundId: round.id, multiplier, resolvedBets: results.length }
  }
}
