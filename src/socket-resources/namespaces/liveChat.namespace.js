import { SOCKET_NAMESPACES } from '../../libs/constants'

/**
 *
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.LIVE_CHATS)

  namespace.on('connection', (socket) => {
    const room = '/CHAT-ROOM:' + socket.handshake.query.meetingId
    socket.join(room)
  })
}
