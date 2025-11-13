import express from 'express'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import BreezeCashController from '../../../controllers/breezeCash.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const breezeCashRoutes = express.Router()

breezeCashRoutes
  .route('/customer').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BreezeCashController.createCustomer,
    responseValidationMiddleware()
  )

breezeCashRoutes
  .route('/create-payment-page').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BreezeCashController.createPaymentPage,
    responseValidationMiddleware()
  )

breezeCashRoutes
  .route('/create-payout-page').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BreezeCashController.createPayoutPage,
    responseValidationMiddleware()
  )

breezeCashRoutes
  .route('/callback').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    // Note: No authentication middleware - webhooks come from Breeze servers
    // Security is handled via signature verification in the service
    BreezeCashController.breezeCashCallBack,
    responseValidationMiddleware()
  )

breezeCashRoutes
  .route('/get-payment-page').get(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BreezeCashController.getPaymentPage,
    responseValidationMiddleware()
  )
export default breezeCashRoutes
