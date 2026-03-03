import { SOCKET_NAMESPACES, SOCKET_ROOMS } from '../../libs/constants'
import authenticationSocketNamespaceMiddleWare from '../middlewares/authenticationSocketNamespace.middleware'
import db from '../../db/models'
import BetBehindEmitter from '../emitters/betBehind.emitter'
import Logger from '../../libs/logger'

/**
 * Bet Behind socket namespace
 *
 * Viewers join a room keyed by meetingId to receive round events.
 * Also joins a personal room for targeted emissions (e.g., insufficient funds).
 *
 * On disconnect, automatically opts the viewer out of bet-behind so they
 * are not charged for rounds they cannot see. This covers tab close,
 * navigation away, internet drop, and browser crash scenarios.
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

    socket.on('disconnect', async () => {
      const userId = socket.auth?.id
      if (!userId || !meetingId) return

      try {
        const { BetBehindSession } = db

        const session = await BetBehindSession.findOne({
          where: { userId, meetingId, isActive: true }
        })

        if (!session) return

        await session.update({ isActive: false })

        const activeCount = await BetBehindSession.count({
          where: { streamerId: session.streamerId, meetingId, isActive: true }
        })

        BetBehindEmitter.emitViewerLeft(meetingId, {
          userId,
          activeViewerCount: activeCount
        })

        Logger.info('BetBehind: Auto-opted out disconnected viewer', { userId, meetingId })
      } catch (error) {
        Logger.error('BetBehind: Failed to auto-opt-out on disconnect', {
          userId,
          meetingId,
          error: error.message
        })
      }
    })
  })
}
