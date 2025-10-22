import { sendResponse } from '../../helpers/response.helpers'
import CalculateRedeemableBalanceService from '../../services/redemption/calculateRedeemableBalance.service'
import InitiateBreezepayRedemptionService from '../../services/redemption/initiateBreezepayRedemption.service'

/**
 * Redemption Controller for handling SC redemption requests
 *
 * @export
 * @class RedemptionController
 */
export default class RedemptionController {
  /**
   * Get redemption eligibility and redeemable balance breakdown
   *
   * @static
   * @param {object} req - request object
   * @param {object} res - response object
   * @param {function} next - next middleware
   * @memberof RedemptionController
   */
  static async getRedemptionEligibility (req, res, next) {
    try {
      const { result, successful, errors } = await CalculateRedeemableBalanceService.execute(
        { userId: req.context.auth.id },
        req.context
      )
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Get redeemable balance (alias for eligibility)
   *
   * @static
   * @param {object} req - request object
   * @param {object} res - response object
   * @param {function} next - next middleware
   * @memberof RedemptionController
   */
  static async getRedeemableBalance (req, res, next) {
    try {
      const { result, successful, errors } = await CalculateRedeemableBalanceService.execute(
        { userId: req.context.auth.id },
        req.context
      )
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Initiate redemption request - Creates BreezePay payout page for instant withdrawal
   *
   * @static
   * @param {object} req - request object
   * @param {object} res - response object
   * @param {function} next - next middleware
   * @memberof RedemptionController
   */
  static async initiateRedemption (req, res, next) {
    try {
      const { result, successful, errors } = await InitiateBreezepayRedemptionService.execute(
        req.body,
        req.context
      )
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
