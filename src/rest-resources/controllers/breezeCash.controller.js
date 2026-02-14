import { sendResponse } from '../../helpers/response.helpers'
import CustomerRequest from '../../services/breezePay/breezeCustomer.service'
import CreatePaymentPageService from '../../services/breezePay/paymentPage.service.js'
import CreatePayoutService from '../../services/breezePay/payoutPage.service.js'
import CancelPayoutService from '../../services/breezePay/cancelPayout.service.js'
import GetPayoutPageService from '../../services/breezePay/getPayoutPage.service.js'
import DepositCallbackService from '../../services/breezePay/depositCallBack.service.js'
import WithdrawCallbackService from '../../services/breezePay/withdrawCallback.service.js'
import GetPaymentPageService from '../../services/breezePay/getPaymentPage.service'
import { DEPOSIT_EVENTS, WITHDRAWAL_EVENTS } from '../../libs/constants'

export default class BreezeCashController {
  static async createCustomer (req, res, next) {
    try {
      const { result, successful, errors } = await CustomerRequest.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createPaymentPage (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePaymentPageService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createPayoutPage (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePayoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async cancelPayout (req, res, next) {
    try {
      const { result, successful, errors } = await CancelPayoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getPayoutPage (req, res, next) {
    try {
      const { result, successful, errors } = await GetPayoutPageService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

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

      const depositEvents = Object.values(DEPOSIT_EVENTS)
      const withdrawalEvents = Object.values(WITHDRAWAL_EVENTS)

      if (depositEvents.includes(type)) {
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
        const { result, successful, errors } = await WithdrawCallbackService.execute(req.body, req.context)
        return sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      }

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
