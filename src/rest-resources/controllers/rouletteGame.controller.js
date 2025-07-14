import { sendResponse } from '../../helpers/response.helpers'
import RouletteGamePlaceBetService from '../../services/game/roulette/rouletteGamePlaceBet.service'
import GetRouletteGameMyBetsService from '../../services/game/roulette/getRouletteGameMyBets.service'
import RouletteGameCheckProvableFairService from '../../services/game/roulette/rouletteGameCheckProvableFair.service'
import RouletteGetHighRollerBetsService from '../../services/game/roulette/rouletteGameGetHighRollerBets.service'
import GetRouletteGameAllBetsService from '../../services/game/roulette/getRouletteGameGetAllBets.service'

/**
 * RouletteGame Controller for handling all the request of /roulette-game path
 *
 * @export
 * @class RouletteGameController
 */
export default class RouletteGameController {
  /**
   * Controller method to handle the request for /place-bet path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof RouletteGameController
   */
  static async placeBet (req, res, next) {
    try {
      const { result, successful, errors } = await RouletteGamePlaceBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /my-bets path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof RouletteGameController
   */
  static async getMyBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetRouletteGameMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /check-fairness path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof RouletteGameController
   */
  static async checkFairness (req, res, next) {
    try {
      const { result, successful, errors } = await RouletteGameCheckProvableFairService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /top-bets path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof RouletteGameController
   */
  static async topBets (req, res, next) {
    try {
      const { result, successful, errors } = await RouletteGetHighRollerBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /all-bets path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof RouletteGameController
   */
  static async allBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetRouletteGameAllBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
