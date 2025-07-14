import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import KYCVerificationController from '../../../controllers/kycVerification.controller'

const kycVerificationRoutes = express.Router()

kycVerificationRoutes
  .route('/create-access-token')
  .get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    KYCVerificationController.createAccessToken,
    responseValidationMiddleware()
  )

kycVerificationRoutes
  .route('/update-kyc-method')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    KYCVerificationController.updateKYCMethod,
    responseValidationMiddleware()
  )

export default kycVerificationRoutes
