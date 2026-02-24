import Flatted from 'flatted'
import { validateData } from '../../helpers/ajv.helpers'
import ajv from '../../libs/ajv'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES } from '../../libs/constants'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'

const atomicRoulettePlacedBetsSchema = {
  type: 'array',
  items: {
    $ref: '/atomicRouletteBet.json#'
  }
}
const atomicRouletteHostPlacedBetsSchema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      userId: { type: 'string' },
      gameId: { type: 'string' },
      roundId: { type: ['string', 'null'] },
      betDetails: { type: 'array' },
      betAmount: { type: 'string' },
      winningNumber: { type: ['number', 'null'] },
      winningAmount: { type: ['number', 'null'] },
      result: { type: 'string' },
      currencyId: { type: 'string' },
      currentGameSettings: { type: 'object' },
      betType: { type: 'string' },
      extraData: { type: ['object', 'null'] },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      user: { $ref: '/user.json' },
      hostUser: { $ref: '/host.json' }
    }
  }
}

const atomicRouletteHostCurrentBetsSchema = {
  type: 'object',
  properties: {
    userId: { type: 'string' },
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

ajv.addSchema(atomicRoulettePlacedBetsSchema, 'emitAtomicRoulettePlacedBets')
ajv.addSchema(atomicRouletteHostPlacedBetsSchema, 'emitAtomicRouletteHostPlacedBets')
ajv.addSchema(atomicRouletteHostCurrentBetsSchema, 'emitAtomicRouletteHostCurrentBets')

/**
 * Atomic Roulette Game Emitter for Emitting things related to the /atomic-roulette namespace
 *
 * @export
 * @class AtomicRouletteEmitter
 */
export default class AtomicRouletteEmitter {
  static async emitAtomicRoulettePlacedBets (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitAtomicRoulettePlacedBets', payload.bets)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_PLACED_BETS, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Atomic Roulette Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static async emitAtomicRouletteHostCurrentBets (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitAtomicRouletteHostCurrentBets', payload)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.HOST_CURRENT_PLACED_BETS, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Atomic Roulette Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static async emitAtomicRouletteHostPlacedBets (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitAtomicRouletteHostPlacedBets', payload.bets)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_HOST_PLACED_BETS, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Atomic Roulette Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitAtomicRouletteTopBets (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitAtomicRouletteTopBets', payload)
      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_TOP_BETS, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting on Atomic Roulette Game Placed Bets' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitGameSelected (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_GAME_SELECTED, { data: payload })
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting Game Selected' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitGameDeselected (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_GAME_DESELECTED, { data: payload })
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting Game Deselected' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitAtomicRouletteStreamEnded (payload) {
    try {
      const room = '/MeetingId:' + payload.meetingId
      payload = Flatted.parse(Flatted.stringify(payload))
      const [isValid, errors] = validateData('emitMeetingEnded', payload)

      if (isValid) {
        socketEmitter.of(SOCKET_NAMESPACES.ATOMIC_ROULETTE).to(room).emit(SOCKET_EMITTERS.ATOMIC_ROULETTE_STREAM_ENDED, { data: payload })
      } else {
        Logger.info('Error In Emitter', { message: 'Validation Error', fault: errors })
      }
    } catch (error) {
      Logger.info('Error In Emitter', { message: 'Error in Emitter while emitting Meeting Ended notification' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
