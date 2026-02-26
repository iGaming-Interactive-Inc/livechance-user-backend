import { sendResponse } from '../../helpers/response.helpers'
import BetBehindOptInService from '../../services/betBehind/optIn.service'
import BetBehindOptOutService from '../../services/betBehind/optOut.service'
import BetBehindUpdateBetAmountService from '../../services/betBehind/updateBetAmount.service'
import BetBehindSelectCasinoGameService from '../../services/betBehind/selectCasinoGame.service'
import BetBehindDeselectCasinoGameService from '../../services/betBehind/deselectCasinoGame.service'
import BetBehindGetActiveSessionService from '../../services/betBehind/getActiveSession.service'

/**
 * BetBehind Controller
 *
 * Handles all REST endpoints for the bet-behind feature:
 * - Viewer: opt-in, opt-out, update bet amount, get session state
 * - Streamer: select casino game, deselect casino game
 *
 * @export
 * @class BetBehindController
 */
export default class BetBehindController {
  static async optIn (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindOptInService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async optOut (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindOptOutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async updateBetAmount (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindUpdateBetAmountService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async selectCasinoGame (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindSelectCasinoGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async deselectCasinoGame (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindDeselectCasinoGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getActiveSession (req, res, next) {
    try {
      const { result, successful, errors } = await BetBehindGetActiveSessionService.execute(
        { meetingId: req.params.meetingId },
        req.context
      )
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
