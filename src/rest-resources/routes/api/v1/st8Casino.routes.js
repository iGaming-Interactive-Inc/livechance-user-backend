import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import St8CasinoController from '../../../controllers/st8Casino.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import casinoResponseValidationMiddleware from '../../../middlewares/casinoResponseValidation.middleware'
import st8ECDSASignatureVerifyMiddleWare from '../../../middlewares/st8ECDSASignatureVerify.middleware'

const st8CasinoRoutes = express.Router()

st8CasinoRoutes
  .route('/launch')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    St8CasinoController.launchGame,
    responseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/check')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.check,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/balance')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.getBalance,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/debit')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.debit,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/credit')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.credit,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/player_profile')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.playerProfile,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/cancel')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.cancel,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/buyin')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.buyin,
    casinoResponseValidationMiddleware()
  )

st8CasinoRoutes
  .route('/payout')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    st8ECDSASignatureVerifyMiddleWare,
    St8CasinoController.payout,
    casinoResponseValidationMiddleware()
  )
export default st8CasinoRoutes
