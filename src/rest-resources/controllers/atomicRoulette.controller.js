import { getCachedData, removeData, setData } from '../../helpers/redis.helpers'
import { sendResponse } from '../../helpers/response.helpers'
import { ATOMIC_ROULETTE_BET_TYPES, DEFAULT_GAME_ID } from '../../libs/constants'
import { BetAlreadyInProgressErrorType } from '../../libs/errorTypes'
import AtomicRouletteCancelBetService from '../../services/game/atomicRoulette/atomicRouletteCancelBet.service'
import AtomicRouletteCheckProvableFairService from '../../services/game/atomicRoulette/atomicRouletteCheckProvableFair.service'
import AtomicRouletteGetAllPlacedHostBetsService from '../../services/game/atomicRoulette/atomicRouletteGetAllHostPlacedBets.service'
import AtomicRouletteGetAllPlacedBetsService from '../../services/game/atomicRoulette/atomicRouletteGetAllPlacedBets.service'
import AtomicRouletteGetHighRollerBetsService from '../../services/game/atomicRoulette/atomicRouletteGetHighRollerBets.service'
import AtomicRouletteGetMyBetsService from '../../services/game/atomicRoulette/atomicRouletteGetMyBets.service'
import AtomicRoulettePlaceBetService from '../../services/game/atomicRoulette/atomicRoulettePlaceBet.service'
import AtomicRoulettePlaceHostBetService from '../../services/game/atomicRoulette/atomicRoulettePlaceHostBet.service'
import GetServerTimeService from '../../services/game/atomicRoulette/atomicRouletteServerTime.service'
import AtomicRouletteTopWinsService from '../../services/game/atomicRoulette/atomicRouletteTopWins.service'
import AtomicRouletteUserBetOnHostBoardService from '../../services/game/atomicRoulette/atomicRouletteUserBetOnHostBoard.service'
import GetAtomicRouletteRoundsDetailsByMeetingIdService from '../../services/game/atomicRoulette/getAtomicRouletteRoundsDetailsByMeetingId.service'
import GetNTPTimeService from '../../services/game/atomicRoulette/getNTPTime.service'
import GetTipsTransactionsService from '../../services/game/atomicRoulette/getTipsTransactions.service'
import GetUserChatService from '../../services/game/atomicRoulette/getUserChat.service'
import SendTipService from '../../services/game/atomicRoulette/sendTip.service'
import StopAtomicRouletteRoundService from '../../services/game/atomicRoulette/stopAtomicRoulette.service'
import UserChatService from '../../services/game/atomicRoulette/userChat.service'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

/**
 * AtomicRoulette Controller for handling all the request of /atomic-roulette path
 *
 * @export
 * @class AtomicRouletteController
 */
export default class AtomicRouletteController {
  /**
   * Controller method to place user's bet.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async placeBet (req, res, next) {
    const cacheTokenKey = `Bet-${DEFAULT_GAME_ID.ATOMIC_ROULETTE}-${req.context.auth.id}`

    try {
      const alreadyPlacedBet = await getCachedData(cacheTokenKey)
      if (alreadyPlacedBet) {
        next(BetAlreadyInProgressErrorType)
        return
      }

      await setData(cacheTokenKey, 'true', 20)

      const { result, successful, errors } = await AtomicRoulettePlaceBetService.execute(req.body, req.context)

      if (!successful) {
        await removeData(cacheTokenKey)
      } else {
        const placedBets = await AtomicRouletteGetAllPlacedBetsService.execute({ roundId: result.roundId, betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET }, req.context)
        if (placedBets.successful) {
          AtomicRouletteEmitter.emitAtomicRoulettePlacedBets({ bets: placedBets.result, meetingId: req.body.meetingId })
        }
      }
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      await removeData(cacheTokenKey)
      next(error)
    }
  }

  /**
   * Controller method to cancel user's bet.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async cancelBet (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteCancelBetService.execute(req.query, req.context)

      if (!successful) {
        return
      }

      const cacheTokenKey = `Bet-${DEFAULT_GAME_ID.ATOMIC_ROULETTE}-${req.context.auth.id}`
      await removeData(cacheTokenKey)

      const placedBets = await AtomicRouletteGetAllPlacedBetsService.execute({ roundId: result }, req.context)

      if (placedBets.failed) {
        return
      }

      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })

      AtomicRouletteEmitter.emitAtomicRoulettePlacedBets(placedBets.result)
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to get a user's bets.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async myBets (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteGetMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to send tip to host.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async sendTip (req, res, next) {
    try {
      const { result, successful, errors } = await SendTipService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to send message.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async createUserChat (req, res, next) {
    try {
      const { result, successful, errors } = await UserChatService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to get all chats of streaming.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async getUserChat (req, res, next) {
    try {
      const { result, successful, errors } = await GetUserChatService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

    /**
   * Controller method to get all chats of streaming.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async getRouletteRoundDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetAtomicRouletteRoundsDetailsByMeetingIdService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to get tips transaction.
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof AtomicRouletteController
  */
  static async getTipsTransactions (req, res, next) {
    try {
      const { result, successful, errors } = await GetTipsTransactionsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async placeHostBet (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRoulettePlaceHostBetService.execute(req.body, req.context)

      if (successful) {
        const placedBets = await AtomicRouletteGetAllPlacedBetsService.execute({ roundId: result.roundId, betType: ATOMIC_ROULETTE_BET_TYPES.HOST_BET }, req.context)
        if (placedBets.successful) {
          AtomicRouletteEmitter.emitAtomicRouletteHostPlacedBets({ bets: placedBets.result, meetingId: req.body.meetingId })
        }
      }
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async placeBetOnHostBoard (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteUserBetOnHostBoardService.execute(req.body, req.context)

      if (successful) {
        const placedBets = await AtomicRouletteGetAllPlacedHostBetsService.execute({ roundId: result.roundId, betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET_ON_HOST_BOARD }, req.context)
        if (placedBets.successful) {
          AtomicRouletteEmitter.emitAtomicRouletteHostPlacedBets({ bets: placedBets.result, meetingId: req.body.meetingId })
        }
      }
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async topBets (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteGetHighRollerBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async topWins (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteTopWinsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async checkFairness (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteCheckProvableFairService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async stopRound (req, res, next) {
    try {
      const { result, successful, errors } = await StopAtomicRouletteRoundService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getServerTime (req, res, next) {
    try {
      const { result, successful, errors } = await GetServerTimeService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getNtpServerTime (req, res, next) {
    try {
      const { result, successful, errors } = await GetNTPTimeService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
