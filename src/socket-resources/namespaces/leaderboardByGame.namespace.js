// src/sockets/namespaces/system.namespace.js
import { SOCKET_NAMESPACES } from '../../libs/constants'
/**
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.SYSTEM)

  namespace.on('connection', (socket) => {
    console.log('Client connected to SYSTEM namespace:', socket.id)

    socket.on('disconnect', () => {
      console.log('Client disconnected from SYSTEM:', socket.id)
    })
  })
}
