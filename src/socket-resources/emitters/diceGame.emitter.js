import Flatted from 'flatted'
import { validateData } from '../../helpers/ajv.helpers'
import ajv from '../../libs/ajv'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'

const diceGamePlacedBetsSchema = {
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

ajv.addSchema(diceGamePlacedBetsSchema, 'emitDiceGamePlacedBets')

/**
 * Dice Game Emitter for Emitting things related to the /dice-game namespace
 *
 * @export
 * @class DiceGameEmitter
 */
export default class DiceGameEmitter {
  static async emitDiceGamePlacedBets (payload) {
    try {
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitDiceGamePlacedBets', payload)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.DICE_GAME).emit(SOCKET_EMITTERS.DICE_GAME_BET, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Dice Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
