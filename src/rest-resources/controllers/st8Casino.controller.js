import { sendResponse } from '../../helpers/response.helpers'
import St8BuyinCallbackService from '../../services/st8Casino/st8BuyinCallback.service'
import St8CancelCallbackService from '../../services/st8Casino/st8CancelCallback.service'
import St8CheckCallbackService from '../../services/st8Casino/st8CheckCallback.service'
import St8CreditCallbackService from '../../services/st8Casino/st8CreditCallback.service'
import St8DebitCallbackService from '../../services/st8Casino/st8DebitCallback.service'
import St8GameLaunchService from '../../services/st8Casino/st8GameLaunch.service'
import St8GetBalanceCallbackService from '../../services/st8Casino/st8GetBalanceCallback.service'
import St8PayoutCallbackService from '../../services/st8Casino/st8PayoutCallback.service'
import St8PlayerProfileCallbackService from '../../services/st8Casino/st8PlayerProfileCallback.service'

/**
 * St8Casino Controller for handling all the request of /st8-casino path
 *
 * @export
 * @class St8CasinoController
 */
export default class St8CasinoController {
  /**
   * Controller method to handle the request for /launch path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof St8CasinoController
   */
  static async launchGame (req, res, next) {
    try {
      const { result, successful, errors } = await St8GameLaunchService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /check path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async check (req, res, next) {
    try {
      const { result, successful, errors } = await St8CheckCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /balance path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async getBalance (req, res, next) {
    try {
      const { result, successful, errors } = await St8GetBalanceCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /debit path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async debit (req, res, next) {
    try {
      const { result, successful, errors } = await St8DebitCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /credit path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async credit (req, res, next) {
    try {
      const { result, successful, errors } = await St8CreditCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /player_profile path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async playerProfile (req, res, next) {
    try {
      const { result, successful, errors } = await St8PlayerProfileCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /cancel path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async cancel (req, res, next) {
    try {
      const { result, successful, errors } = await St8CancelCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /buyin path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async buyin (req, res, next) {
    try {
      const { result, successful, errors } = await St8BuyinCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for /payout path
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof St8CasinoController
 */
  static async payout (req, res, next) {
    try {
      const { result, successful, errors } = await St8PayoutCallbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
