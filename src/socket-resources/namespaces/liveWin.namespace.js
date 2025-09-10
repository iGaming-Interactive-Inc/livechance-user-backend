// src/sockets/namespaces/liveWins.namespace.js
import { SOCKET_NAMESPACES } from '../../libs/constants'

/**
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.LIVE_WINS)

  namespace.on('connection', (socket) => {
    console.log('Client connected to LIVE_WINS namespace:', socket.id)

    socket.on('disconnect', () => {
      console.log('Client disconnected from LIVE_WINS:', socket.id)
    })
  })
}
