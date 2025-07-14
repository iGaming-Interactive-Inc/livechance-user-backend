import express from 'express'
import isWebSiteUpOrNotController from '../../../controllers/isWebSiteUpOrNot.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const isWebSiteUpOrNotRoutes = express.Router()
// send-verify-email route
isWebSiteUpOrNotRoutes
  .route('/is-website-up-or-not')
  .get(
    contextMiddleware(true),
    requestValidationMiddleware(),
    isWebSiteUpOrNotController.isWebsiteUpOrNot,
    responseValidationMiddleware()
  )

export default isWebSiteUpOrNotRoutes
