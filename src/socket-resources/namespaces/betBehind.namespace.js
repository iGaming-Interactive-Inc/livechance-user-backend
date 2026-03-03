import { SOCKET_NAMESPACES, SOCKET_ROOMS } from '../../libs/constants'
import authenticationSocketNamespaceMiddleWare from '../middlewares/authenticationSocketNamespace.middleware'
import db from '../../db/models'
import BetBehindEmitter from '../emitters/betBehind.emitter'
import Logger from '../../libs/logger'
import { setData, removeData } from '../../helpers/redis.helpers'
import refundPendingRound from '../../services/betBehind/refundPendingRound'

/**
 * Bet Behind socket namespace
 *
 * Viewers join a room keyed by meetingId to receive round events.
 * Also joins a personal room for targeted emissions (e.g., insufficient funds).
 *
 * On disconnect:
 * - Viewers are automatically opted out (isActive = false) so they are not
 *   charged for rounds they cannot see.
 * - Streamers with pending rounds are tracked in Redis. After a 60-second
 *   grace period (to let Tequity settle naturally), any still-pending rounds
 *   are refunded to protect viewer wallets.
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.BET_BEHIND)

  namespace.use(authenticationSocketNamespaceMiddleWare)

  namespace.on('connection', (socket) => {
    const meetingId = socket.handshake.query.meetingId
    if (meetingId) {
      socket.join('/MeetingId:' + meetingId)
    }
    // Personal room for targeted events (insufficient funds, wallet updates)
    socket.join(SOCKET_ROOMS.BET_BEHIND_USER + ':' + socket.auth.id)

    // Clear offline marker on (re)connect — idempotent, safe for both streamers and viewers
    if (meetingId && socket.auth?.id) {
      removeData(`bb:streamer-offline:${socket.auth.id}:${meetingId}`)
    }

    socket.on('disconnect', async () => {
      const userId = socket.auth?.id
      if (!userId || !meetingId) return

      try {
        const { BetBehindSession, BetBehindRound } = db

        // --- Viewer auto-opt-out ---
        const session = await BetBehindSession.findOne({
          where: { userId, meetingId, isActive: true }
        })

        if (session) {
          await session.update({ isActive: false })

          const activeCount = await BetBehindSession.count({
            where: { streamerId: session.streamerId, meetingId, isActive: true }
          })

          BetBehindEmitter.emitViewerLeft(meetingId, {
            userId,
            activeViewerCount: activeCount
          })

          Logger.info('BetBehind: Auto-opted out disconnected viewer', { userId, meetingId })
        }

        // --- Streamer disconnect: schedule refund for pending rounds ---
        // A viewer won't have rounds as streamerId — this naturally differentiates
        const pendingRounds = await BetBehindRound.findAll({
          where: { streamerId: userId, meetingId, status: 'pending' }
        })

        if (pendingRounds.length > 0) {
          // Mark streamer as offline in Redis (for the stale round sweep)
          await setData(`bb:streamer-offline:${userId}:${meetingId}`, Date.now().toString(), 3600)

          Logger.warn('BetBehind: Streamer disconnected with pending rounds', {
            userId,
            meetingId,
            pendingRoundCount: pendingRounds.length,
            roundIds: pendingRounds.map(r => r.id)
          })

          // Grace period: 60 seconds for Tequity to naturally settle
          for (const round of pendingRounds) {
            setTimeout(async () => {
              try {
                const result = await refundPendingRound(round.id)
                if (result.refunded) {
                  Logger.info('BetBehind: Refunded pending round after streamer disconnect', {
                    roundId: round.id, meetingId, refundedBets: result.betCount
                  })
                }
              } catch (error) {
                Logger.error('BetBehind: Failed to refund after streamer disconnect', {
                  roundId: round.id, meetingId, error: error.message
                })
              }
            }, 60_000)
          }
        }
      } catch (error) {
        Logger.error('BetBehind: Failed to handle disconnect', {
          userId,
          meetingId,
          error: error.message
        })
      }
    })
  })
}
