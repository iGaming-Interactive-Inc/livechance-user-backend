import { SOCKET_NAMESPACES, SOCKET_EMITTERS, SOCKET_ROOMS } from '../../libs/constants'
import authenticationSocketNamespaceMiddleWare from '../middlewares/authenticationSocketNamespace.middleware'

/**
 * Bet Behind socket namespace
 *
 * Viewers join a room keyed by meetingId to receive round events.
 * Also joins a personal room for targeted emissions (e.g., insufficient funds).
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

    // Relay screen share state from streamer to all viewers in the room
    socket.on(SOCKET_EMITTERS.BET_BEHIND_SCREEN_SHARE_UPDATE, (payload) => {
      if (meetingId) {
        const room = '/MeetingId:' + meetingId
        socket.to(room).emit(SOCKET_EMITTERS.BET_BEHIND_SCREEN_SHARE_UPDATE, {
          data: { isActive: !!payload?.data?.isActive }
        })
      }
    })
  })
}
