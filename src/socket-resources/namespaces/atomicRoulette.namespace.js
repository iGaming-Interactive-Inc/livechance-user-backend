import { SOCKET_NAMESPACES } from '../../libs/constants'
import AtomicRouletteListener from '../listener/atomicRoulette.listener'

/**
 *
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE)

  namespace.on('connection', (socket) => {
    const room = '/MeetingId:' + socket.handshake.query.meetingId
    socket.join(room)
    AtomicRouletteListener.listenAtomicRouletteHostCurrentBets(socket)
  })
}
