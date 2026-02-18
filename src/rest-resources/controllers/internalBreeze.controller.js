import { sendResponse } from '../../helpers/response.helpers'
import ReleasePayoutService from '../../services/breezePay/releasePayout.service'
import DeclinePayoutService from '../../services/breezePay/declinePayout.service'
import ListPayoutsService from '../../services/breezePay/listPayouts.service'

export default class InternalBreezeController {
  static async releasePayout (req, res, next) {
    try {
      const { result, successful, errors } = await ReleasePayoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async declinePayout (req, res, next) {
    try {
      const { result, successful, errors } = await DeclinePayoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async listPayouts (req, res, next) {
    try {
      const { result, successful, errors } = await ListPayoutsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
