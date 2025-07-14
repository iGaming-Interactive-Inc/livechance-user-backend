import Flatted from 'flatted'
import { validateData } from '../../helpers/ajv.helpers'
import ajv from '../../libs/ajv'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'

const rouletteGamePlacedBetsSchema = {
  type: 'object',
  properties: {
    bets: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        userId: { type: 'string' },
        betAmount: { type: 'string' },
        winningAmount: { type: ['string', 'null'] },
        result: { type: 'string' },
        currencyId: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
        user: {
          type: 'object',
          properties: {
            userName: { type: 'string' }
          }
        },
        game: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' }
          }
        }
      }
    }
  }
}

ajv.addSchema(rouletteGamePlacedBetsSchema, 'emitRouletteGamePlacedBets')

/**
 * Roulette Game Emitter for Emitting things related to the /roulette-game namespace
 *
 * @export
 * @class RouletteGameEmitter
 */
export default class RouletteGameEmitter {
  static async emitRouletteGamePlacedBets (payload) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitRouletteGamePlacedBets', payload)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ROULETTE_GAME).emit(SOCKET_EMITTERS.ROULETTE_GAME_BET, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Roulette Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
