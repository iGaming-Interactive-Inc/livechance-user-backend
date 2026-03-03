import { plus } from 'number-precision'
import db, { sequelize } from '../../db/models'
import Logger from '../../libs/logger'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

/**
 * Refund all viewers for a pending bet-behind round.
 *
 * Called when a streamer disconnects mid-round and Tequity has not settled
 * within the grace period (60s from disconnect handler, 5 min from sweep).
 *
 * Uses an atomic conditional update (WHERE status = 'pending') so that if
 * Tequity settles the round concurrently (processStreamerWin), only one
 * process wins — the other safely skips. This prevents double-credit.
 *
 * @param {string} roundId - UUID of the BetBehindRound to refund
 * @returns {{ refunded: boolean, betCount: number }}
 */
export default async function refundPendingRound (roundId) {
  const { BetBehindRound, BetBehindBet, Wallet } = db

  // Atomic claim: only succeeds if round is still pending.
  // If processStreamerWin already set status='resolved', this returns 0 and we skip.
  const [affectedCount] = await BetBehindRound.update(
    { status: 'failed' },
    { where: { id: roundId, status: 'pending' } }
  )

  if (affectedCount === 0) {
    Logger.info('BetBehind: Round already resolved/failed, skipping refund', { roundId })
    return { refunded: false, betCount: 0 }
  }

  // Fetch the round (now guaranteed status='failed' by us) for metadata
  const round = await BetBehindRound.findOne({ where: { id: roundId } })

  // Refund all pending bets inside a transaction
  const results = await sequelize.transaction(async (t) => {
    const pendingBets = await BetBehindBet.findAll({
      where: { roundId, status: 'pending' },
      transaction: t
    })

    const betResults = []

    for (const bet of pendingBets) {
      const refundAmount = parseFloat(bet.betAmount)

      // Lock and credit the viewer's wallet
      const wallet = await Wallet.findOne({
        where: { ownerId: bet.userId, primary: true },
        lock: t.LOCK.UPDATE,
        transaction: t
      })

      if (wallet) {
        const newBalance = plus(parseFloat(wallet.amount), refundAmount)
        await wallet.update({ amount: newBalance }, { transaction: t })
        WalletEmitter.emitUserWalletBalance({ ...wallet.toJSON(), amount: newBalance }, bet.userId)
      }

      await bet.update({ status: 'refunded', winAmount: refundAmount }, { transaction: t })

      betResults.push({
        userId: bet.userId,
        betAmount: refundAmount,
        winAmount: refundAmount,
        status: 'refunded'
      })
    }

    return betResults
  })

  // Emit refund event to all viewers in the stream (after commit)
  BetBehindEmitter.emitRoundRefunded(round.meetingId, {
    roundId: round.id,
    multiplier: 1,
    streamerBetAmount: parseFloat(round.streamerBetAmount),
    streamerWinAmount: 0,
    results
  })

  Logger.info('BetBehind: Refunded pending round', {
    roundId,
    meetingId: round.meetingId,
    refundedBets: results.length
  })

  return { refunded: true, betCount: results.length }
}
