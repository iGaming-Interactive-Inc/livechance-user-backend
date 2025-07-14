import Flatted from 'flatted'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'
import socketEmitter from '../../libs/socketEmitter'
import Logger from '../../libs/logger'

export default class TransactionEmitter {
  static async emitTransaction (payload) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      const room = '/TRANSACTION:' + payload.hostId
      socketEmitter.of(SOCKET_NAMESPACES.TRANSACTION).to(room).emit(SOCKET_EMITTERS.LIVE_CHATS_VIEW, { data: payload })
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting transaction' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
