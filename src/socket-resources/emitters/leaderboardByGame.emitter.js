import Flatted from 'flatted'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'

/**
 * Emit leaderboard data for a given game
 * @param {number} gameId
 */
export default class LeaderboardEmitter {
    static async emitLeaderboard(payload){
        try { 
            payload = Flatted.parse(Flatted.stringify(payload))
            const namespace = socketEmitter.of(SOCKET_NAMESPACES.SYSTEM)
            namespace.emit(SOCKET_EMITTERS.LEADERBOARD_VIEW, { data : payload })
        }catch (error) {
      Logger.info('Error In LeaderboardEmitter', {
        message: 'Error emitting leaderboard by game event',
        exception: error
      })
    }
  }
}