import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import internalAuthMiddleware from '../../../middlewares/internalAuth.middleware'
import InternalBreezeController from '../../../controllers/internalBreeze.controller'

const internalBreezeRoutes = express.Router()

internalBreezeRoutes
  .route('/release-payout')
  .post(
    internalAuthMiddleware,
    contextMiddleware(true),
    requestValidationMiddleware(),
    InternalBreezeController.releasePayout,
    responseValidationMiddleware()
  )

internalBreezeRoutes
  .route('/decline-payout')
  .post(
    internalAuthMiddleware,
    contextMiddleware(true),
    requestValidationMiddleware(),
    InternalBreezeController.declinePayout,
    responseValidationMiddleware()
  )

internalBreezeRoutes
  .route('/list-payouts')
  .get(
    internalAuthMiddleware,
    contextMiddleware(false),
    requestValidationMiddleware(),
    InternalBreezeController.listPayouts,
    responseValidationMiddleware()
  )

export default internalBreezeRoutes
