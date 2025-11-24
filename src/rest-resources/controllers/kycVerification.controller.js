import { sendResponse } from '../../helpers/response.helpers'
import CreateAccessToken from '../../services/KYC/createAccessToken.service'
import UpdateKycMethodService from '../../services/KYC/updateKycMethodService.service'

/**
 * kyc Controller for handling all the request of /kyc path
 *
 * @export
 * @class BonusController
 */
export default class KYCVerificationController {
  /**
   * Controller method to handle the request for /list-referral-bonuses path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof KYCVerificationController
   */
  static async createAccessToken (req, res, next) {
    try {
      const { result, successful, errors } = await CreateAccessToken.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async updateKYCMethod (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateKycMethodService.execute({
        payload: req.body,
        rawBody: req.rawBody,
        headers: req.headers
      }, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
