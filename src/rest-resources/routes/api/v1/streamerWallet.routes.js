import express from 'express'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import StreamerWalletController from '../../../controllers/streamerWallet.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const streamerWalletRoutes = express.Router()

streamerWalletRoutes
  .route('/balance').get(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    StreamerWalletController.getBalance,
    responseValidationMiddleware()
  )

streamerWalletRoutes
  .route('/transactions').get(
    contextMiddleware(false),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    StreamerWalletController.getTransactions,
    responseValidationMiddleware()
  )

streamerWalletRoutes
  .route('/withdraw').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    StreamerWalletController.withdraw,
    responseValidationMiddleware()
  )

export default streamerWalletRoutes
