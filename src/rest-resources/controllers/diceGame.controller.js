import { sendResponse } from '../../helpers/response.helpers'
import DiceGameCheckProvableFairService from '../../services/game/dice/diceGameCheckProvableFair.service'
import DiceGameGetAllBetsService from '../../services/game/dice/diceGameGetAllBets.service'
import DiceGetHighRollerBetsService from '../../services/game/dice/diceGameGetHighRollerBets.service'
import DiceGameGetMyBetsService from '../../services/game/dice/diceGameGetMyBets.service'
import DiceGamePlaceBetService from '../../services/game/dice/diceGamePlaceBet.service'

/**
 * DiceGame Controller for handling Dice Game
 *
 * @export
 * @class DiceGameController
 */
export default class DiceGameController {
  static async getBets (req, res, next) {
    try {
      const { result, successful, errors } = await DiceGameGetMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async placeBet (req, res, next) {
    try {
      const { result, successful, errors } = await DiceGamePlaceBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async checkFairness (req, res, next) {
    try {
      const { result, successful, errors } = await DiceGameCheckProvableFairService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async allBets (req, res, next) {
    try {
      const { result, successful, errors } = await DiceGameGetAllBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async topBets (req, res, next) {
    try {
      const { result, successful, errors } = await DiceGetHighRollerBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
