import { sendResponse } from '../../helpers/response.helpers'
import CustomerRequest from '../../services/breezePay/breezeCustomer.service'
import CreatePaymentPageService from '../../services/breezePay/paymentPage.service.js'
import CreatePayoutService from '../../services/breezePay/payoutPage.service.js'
import DepositCallbackService from '../../services/breezePay/depositCallBack.service.js'
import WithdrawCallbackService from '../../services/breezePay/withdarawCallBack.service.js'
import GetPaymentPageService from '../../services/breezePay/getPaymentPage.service'
/**
 * cryptoPay Controller for handling all the request of /cryptoPay
 *
 * @export
 * @class CryptoPay
 */
export default class BreezeCashController {
  /**
   * Controller method to handle the request for /deposit-callback
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof BreezeCashController
   */
  static async createCustomer (req, res, next) {
    try {
      const { result, successful, errors } = await CustomerRequest.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      console.log(error)

      next(error)
    }
  }

  static async createPaymentPage (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePaymentPageService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      console.log(error)

      next(error)
    }
  }

  static async createPayoutPage (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePayoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      console.log(error)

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
     * @memberof CoinPayment
     */
  static async depositCallback (req, res, next) {
    try {
      const { result, successful, errors } = await DepositCallbackService.execute(req.body, req.context)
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
     * @memberof CoinPayment
     */
  static async withdrawCallback (req, res, next) {
    try {
      const { result, successful, errors } = await WithdrawCallbackService.execute(req.body, req.context)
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
     * @memberof CoinPayment
     */
  static async getPaymentPage (req, res, next) {
    try {
      const { result, successful, errors } = await GetPaymentPageService.execute(req.query, req.context)
      // console.log(req.query, 'req.query=========')
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
