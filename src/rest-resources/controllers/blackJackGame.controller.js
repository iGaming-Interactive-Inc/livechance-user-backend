import { sendResponse } from '../../helpers/response.helpers'
import BlackJackGameHitService from '../../services/game/blackJack/blackJackGameHit.service'
import BlackJackGameStandService from '../../services/game/blackJack/blackJackGameStand.service'
import BlackJackGamePlaceBetService from '../../services/game/blackJack/blackJackGamePlaceBet.service'
import BlackJackGameSplitBetService from '../../services/game/blackJack/blackJackGameSplitBet.service'
import BlackJackGameDoubleBetService from '../../services/game/blackJack/blackJackGameDoubleBet.service'
import GetBlackJackUnfinishedBetService from '../../services/game/blackJack/getBlackJackUnfinishedBet.service'
import BlackJackGamePlaceInsuranceService from '../../services/game/blackJack/blackJackGamePlaceInsurance.service'
import UpdateBlackJackCurrentHandStatusService from '../../services/game/blackJack/updateBlackJackCurrentHandStatus.service'
import BlackJackGetHighRollerBetsService from '../../services/game/blackJack/blackJackGetHighRollerBets.service'
import BlackJackGetAllBetsService from '../../services/game/blackJack/blackJackGetAllBets.service'
import BlackJackGetMyBetsService from '../../services/game/blackJack/blackJackGetMyBets.service'
import CheckProvableFairService from '../../services/game/blackJack/blackJackGameCheckProvableFair.service'
import BlackJackGetBetsService from '../../services/game/blackJack/blackJackGetBets.service'

/**
 * BlackJack Controller for handling BlackJack Game
 *
 * @export
 * @class BlackJackGameController
 */
export default class BlackJackGameController {
  static async placeBet (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGamePlaceBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async hit (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGameHitService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async stand (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGameStandService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async doubleBet (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGameDoubleBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async splitBet (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGameSplitBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async placeInsurance (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGamePlaceInsuranceService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getBlackJackUnfinishedBet (req, res, next) {
    try {
      const { result, successful, errors } = await GetBlackJackUnfinishedBetService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async updateCurrentHandStatus (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateBlackJackCurrentHandStatusService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async topBets (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGetHighRollerBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async allBets (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGetAllBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async myBets (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGetMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async checkFairness (req, res, next) {
    try {
      const { result, successful, errors } = await CheckProvableFairService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getBets (req, res, next) {
    try {
      const { result, successful, errors } = await BlackJackGetBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
