import Flatted from 'flatted'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES, SOCKET_ROOMS } from '../../libs/constants'

/**
 * Host Wallet Emitter for Emitting things related to the /wallet namespace
 *
 * @export
 * @class HostWalletEmitter
 */
export default class HostWalletEmitter {
  static async emitHostWalletBalance (payload, hostId) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      const room = SOCKET_ROOMS.HOST_WALLET_USER + ':' + hostId
      socketEmitter.of(SOCKET_NAMESPACES.HOST_WALLET).to(room).emit(SOCKET_EMITTERS.HOST_WALLET_USER_WALLET_BALANCE, { data: payload })
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Host Wallet Balance' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
