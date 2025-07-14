import express from 'express'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import CryptoPayController from '../../../controllers/cryptoPay.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const cryptoPayRoutes = express.Router()

cryptoPayRoutes
  .route('/callback-handler').post(
    contextMiddleware(true),
    requestValidationMiddleware({}),
    CryptoPayController.cryptopayCallBack, // Ensure this matches the method in the controller
    responseValidationMiddleware({})
  )

cryptoPayRoutes
  .route('/generate-address').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    CryptoPayController.generateAddress, // Ensure this matches the method in the controller
    responseValidationMiddleware()
  )

cryptoPayRoutes
  .route('/withdraw-request').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    CryptoPayController.withdrawRequest,
    responseValidationMiddleware()
  )

// cryptoPayRoutes
//   .route('/withdraw_callback').post(
//     contextMiddleware(true),
//     requestValidationMiddleware(),
//     CryptoPayController.withdrawCallBack,
//     responseValidationMiddleware()
//   )

export default cryptoPayRoutes
