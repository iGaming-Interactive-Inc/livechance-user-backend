import { sendResponse } from '../../helpers/response.helpers'
import DepositCallback from '../../services/cryptoPay/depositCallBack.service'
import WithdrawalCallbackService from '../../services/cryptoPay/withdrawalCallBack.service'
import WithdrawRequest from '../../services/cryptoPay/withdrawRequest.service'
import GenerateAddressService from '../../services/cryptoPay/generateAddress.service.js'

/**
 * cryptoPay Controller for handling all the request of /cryptoPay
 *
 * @export
 * @class CryptoPay
 */
export default class CryptoPayController {
  /**
   * Controller method to handle the request for /deposit-callback
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof CryptoPayController
   */
  static async cryptopayCallBack (req, res, next) {
    try {
      if (req.body.type === 'ChannelPayment') {
        const { result, successful, errors } = await DepositCallback.execute(req.body, req.context)
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      }
      if (req.body.type === 'CoinWithdrawal') {
        const { result, successful, errors } = await WithdrawalCallbackService.execute(req.body, req.context)
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      }
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /deposit-callback
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof CryptoPayController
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
   * Controller method to handle the request for /deposit-callback
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof CryptoPayController
   */
  static async withdrawRequest (req, res, next) {
    try {
      const { result, successful, errors } = await WithdrawRequest.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  // /**
  //  * Controller method to handle the request for /deposit-callback
  //  *
  //  * @static
  //  * @param {object} req - object contains all the request params sent from the client
  //  * @param {object} res - object contains all the response params sent to the client
  //  * @param {function} next - function to execute next middleware
  //  * @memberof CryptoPayController
  //  */
  // static async withdrawCallBack (req, res, next) {
  //   try {
  //     const { result, successful, errors } = await WithdrawalCallbackService.execute(req.body, req.context)
  //     sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
  //   } catch (error) {
  //     next(error)
  //   }
  // }
}
