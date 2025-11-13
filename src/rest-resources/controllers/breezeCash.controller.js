import { sendResponse } from '../../helpers/response.helpers'
import CustomerRequest from '../../services/breezePay/breezeCustomer.service'
import CreatePaymentPageService from '../../services/breezePay/paymentPage.service.js'
import CreatePayoutService from '../../services/breezePay/payoutPage.service.js'
import DepositCallbackService from '../../services/breezePay/depositCallBack.service.js'
import WithdrawCallbackService from '../../services/breezePay/withdarawCallBack.service.js'
import GetPaymentPageService from '../../services/breezePay/getPaymentPage.service'
import { DEPOSIT_EVENTS, WITHDRAWAL_EVENTS } from '../../libs/constants'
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
  static async getPaymentPage (req, res, next) {
    try {
      const { result, successful, errors } = await GetPaymentPageService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async breezeCashCallBack (req, res, next) {
    try {
      const { type, data } = req.body

      console.log(`📥 BREEZE CALLBACK: Received webhook type: ${type}`)

      // Add rawBody to context for signature verification
      req.context.rawBody = req.rawBody

      // Convert constants object to array of values
      const depositEvents = Object.values(DEPOSIT_EVENTS)
      const withdrawalEvents = Object.values(WITHDRAWAL_EVENTS)

      if (depositEvents.includes(type)) {
        // For deposit callbacks, extract data for backward compatibility
        const depositPayload = {
          type,
          status: data?.status,
          pageId: data?.pageId,
          amount: data?.amount,
          ...req.body
        }
        const { result, successful, errors } = await DepositCallbackService.execute(depositPayload, req.context)
        return sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      }

      if (withdrawalEvents.includes(type)) {
        // For withdrawal callbacks, pass the full webhook structure
        const { result, successful, errors } = await WithdrawCallbackService.execute(req.body, req.context)
        return sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      }

      // Unknown event type
      console.warn(`⚠️ BREEZE CALLBACK: Unknown webhook type: ${type}`)
      return sendResponse({ req, res, next }, {
        result: null,
        successful: false,
        serviceErrors: [`Unknown webhook type: ${type}`]
      })
    } catch (error) {
      console.error('❌ BREEZE CALLBACK: Error processing webhook', error)
      next(error)
    }
  }
}
