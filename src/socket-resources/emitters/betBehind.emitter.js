import Flatted from 'flatted'
import Logger from '../../libs/logger'
import socketEmitter from '../../libs/socketEmitter'
import { SOCKET_EMITTERS, SOCKET_NAMESPACES, SOCKET_ROOMS } from '../../libs/constants'

/**
 * Bet Behind Emitter for real-time events on the /bet-behind namespace
 *
 * Room-based events go to '/MeetingId:{meetingId}' (all viewers in the stream).
 * User-targeted events go to '/bet-behind/user:{userId}' (single viewer).
 *
 * @export
 * @class BetBehindEmitter
 */
export default class BetBehindEmitter {
  static emitRoundStarted (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_ROUND_STARTED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting roundStarted' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitRoundResolved (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_ROUND_RESOLVED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting roundResolved' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitRoundRefunded (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_ROUND_REFUNDED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting roundRefunded' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitViewerJoined (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_VIEWER_JOINED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting viewerJoined' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitViewerLeft (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_VIEWER_LEFT, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting viewerLeft' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitGameSelected (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_GAME_SELECTED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting gameSelected' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitGameDeselected (meetingId, data) {
    try {
      const room = '/MeetingId:' + meetingId
      const payload = Flatted.parse(Flatted.stringify(data))
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_GAME_DESELECTED, { data: payload })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting gameDeselected' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitInsufficientFunds (meetingId, userId) {
    try {
      const room = SOCKET_ROOMS.BET_BEHIND_USER + ':' + userId
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(SOCKET_EMITTERS.BET_BEHIND_INSUFFICIENT_FUNDS, { data: { userId } })
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting insufficientFunds' })
      Logger.info('Actual Error', { exception: error })
    }
  }

  static emitAutoOptedOut (meetingId, userId) {
    try {
      const room = SOCKET_ROOMS.BET_BEHIND_USER + ':' + userId
      socketEmitter.of(SOCKET_NAMESPACES.BET_BEHIND).to(room).emit(
        SOCKET_EMITTERS.BET_BEHIND_AUTO_OPTED_OUT,
        { data: { userId, meetingId, reason: 'round_limit_reached' } }
      )
    } catch (error) {
      Logger.info('Error In BetBehindEmitter', { message: 'Error emitting autoOptedOut' })
      Logger.info('Actual Error', { exception: error })
    }
  }
}
