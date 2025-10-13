import { SOCKET_NAMESPACES } from '../../libs/constants'
import LiveChatListener from '../listener/livechat.listener'
import contextSocketMiddleware from '../middlewares/contextSocket.middleware'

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
    socket.use(contextSocketMiddleware(socket))
    LiveChatListener.listenLiveChatData(socket)
  })
}
