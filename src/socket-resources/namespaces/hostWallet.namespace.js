import { SOCKET_NAMESPACES, SOCKET_ROOMS } from '../../libs/constants'
import hostAuthenticationSocketNamespaceMiddleWare from '../middlewares/hostAuthenticationSocketNamespace.middleware'

/**
 *
 *
 * @export
 * @param {import('socket.io').Server} io
 */
export default function (io) {
  const namespace = io.of(SOCKET_NAMESPACES.HOST_WALLET)
  namespace.use(hostAuthenticationSocketNamespaceMiddleWare)

  namespace.on('connection', (socket) => {
    socket.join(SOCKET_ROOMS.HOST_WALLET_USER + ':' + socket.auth.id)
  })
}
