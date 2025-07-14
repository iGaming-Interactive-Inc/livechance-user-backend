import GenerateAddressService from '../../services/wallet/generateAddress.service'
import WithdrawRequestService from '../../services/wallet/withdrawRequest.service'
import { sendResponse } from '../../helpers/response.helpers'
import CreateWalletService from '../../services/wallet/createWallet.service'

/**
 * Wallet Controller for handling all the request of /wallet path
 *
 * @export
 * @class WalletController
 */
export default class WalletController {
  /**
   * Controller method to handle the request for /generate-address path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof WallerController
   */
  static async generateAddress (req, res, next) {
    try {
      const { result, successful, errors } = await GenerateAddressService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /create-wallet path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof WallerController
   */
  static async createWallet (req, res, next) {
    try {
      const { result, successful, errors } = await CreateWalletService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /withdraw-request path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof WallerController
   */
  static async withdrawRequest (req, res, next) {
    try {
      const { result, successful, errors } = await WithdrawRequestService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
