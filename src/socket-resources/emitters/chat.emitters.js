import Flatted from 'flatted'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'
import socketEmitter from '../../libs/socketEmitter'
import Logger from '../../libs/logger'

export default class LiveChatsEmitter {
  static async emitLiveChats (payload) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      const room = '/CHAT-ROOM:' + payload.meetingId
      socketEmitter.of(SOCKET_NAMESPACES.LIVE_CHATS).to(room).emit(SOCKET_EMITTERS.LIVE_CHATS_VIEW, { data: payload })
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on User Wallet Balance' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
