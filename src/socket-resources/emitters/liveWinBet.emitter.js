
import Flatted from 'flatted'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'

/**
 * LiveWins Emitter for Emitting big win events in real-time to the frontend
 *
 * @export
 * @class LiveWinsEmitter
 */
export default class LiveWinsEmitter {
  static async emitLiveWins (payload) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      console.log(payload, '================payloadpayloadpayloadpayload')

      const namespace = socketEmitter.of(SOCKET_NAMESPACES.LIVE_WINS)
      namespace.emit(SOCKET_EMITTERS.LIVE_WINS_VIEW, { data: payload })
    } catch (error) {
      Logger.info('Error In LiveWinsEmitter', {
        message: 'Error emitting live win event',
        exception: error
      })
    }
  }
}
