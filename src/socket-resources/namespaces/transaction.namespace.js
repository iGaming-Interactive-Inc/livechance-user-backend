import { SOCKET_NAMESPACES } from '../../libs/constants'

/**
 *
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.TRANSACTION)

  namespace.on('connection', (socket) => {
    const room = '/TRANSACTION:' + socket.handshake.query.meetingId
    socket.join(room)
  })
}
