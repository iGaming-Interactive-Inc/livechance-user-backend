import { sendResponse } from '../../helpers/response.helpers'
import CreateUserReportService from '../../services/reporting/createUserReport.service'

export default class ReportingController {
  static async createReport (req, res, next) {
    try {
      const { result, successful, errors } = await CreateUserReportService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}