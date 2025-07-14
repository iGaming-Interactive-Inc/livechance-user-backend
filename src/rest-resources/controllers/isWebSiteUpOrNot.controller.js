import { sendResponse } from '../../helpers/response.helpers'
import isWebsiteUpOrNotService from '../../services/checkStatusOfWebSite/isWebsiteUpOrNot.service'
/**
 * User Controller for handling all the request of /user path
 *
 * @export
 * @class UserController
 */
export default class isWebSiteUpOrNotController {
  /**
 * It is responsible for verifying user's email, if the given token and userId
 * matches the original one.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async isWebsiteUpOrNot (req, res, next) {
    try {
      const { result, successful, errors } = await isWebsiteUpOrNotService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
