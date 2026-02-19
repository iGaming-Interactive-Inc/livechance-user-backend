import express from 'express'
import ReportingController from '../../../controllers/reporting.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const reportingRoutes = express.Router()

const createReportSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      reportLabel: { type: 'string' },
      description: { type: 'string' }
    },
    required: ['reportLabel', 'description']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        message: { type: 'string' }
      }
    }
  }
}

reportingRoutes
  .route('/report')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(createReportSchema),
    ReportingController.createReport,
    responseValidationMiddleware(createReportSchema)
  )

export default reportingRoutes