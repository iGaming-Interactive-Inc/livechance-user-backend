import Flatted from 'flatted'
import { validateData } from '../../helpers/ajv.helpers'
import ajv from '../../libs/ajv'
import { SOCKET_LISTENERS } from '../../libs/constants'
import Logger from '../../libs/logger'
import AtomicRouletteEmitter from '../emitters/atomicRoulette.emitter'

const atomicRouletteHostCurrentBetsSchema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    data: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          betType: { type: 'string' },
          betNumber: { type: 'number' },
          amount: { type: 'number' }
        }
      }
    }
  }
}

ajv.addSchema(atomicRouletteHostCurrentBetsSchema, 'listenAtomicRouletteHostCurrentBets')
/**
 * Atomic Roulette Game listener for listening to host-selected bets in the /atomic-roulette namespace.
 *
 * @export
 * @class AtomicRouletteListener
 */
export default class AtomicRouletteListener {
  static async listenAtomicRouletteHostCurrentBets (socket) {
    socket.on(SOCKET_LISTENERS.HOST_CURRENT_PLACED_BETS, (data) => {
      try {
        data = Flatted.parse(Flatted.stringify(data))
        const [isValid, errors] = validateData('listenAtomicRouletteHostCurrentBets', data)
        if (isValid) {
          AtomicRouletteEmitter.emitAtomicRouletteHostCurrentBets(data)
        } else { Logger.warn('Validation failed', { errors }) }
      } catch (error) {
        Logger.error('Error processing HOST_CURRENT_PLACED_BETS event', { exception: error })
      }
    })
  }
}
