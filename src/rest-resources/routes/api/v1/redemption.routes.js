import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { rateLimiterMiddleware } from '../../../middlewares/rateLimiter.middleware'
import RedemptionController from '../../../controllers/redemption.controller'

const redemptionRoutes = express.Router()

// Schema for getting eligibility (no params needed)
const getEligibilitySchema = {
  querySchema: {
    type: 'object',
    properties: {}
  }
}

// Schema for initiating redemption
const initiateRedemptionSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      amount: { type: 'number', minimum: 100 }
    },
    required: ['amount']
  }
}

// GET /redemption/eligibility - Check if user can redeem
redemptionRoutes
  .route('/eligibility')
  .get(
    rateLimiterMiddleware(50, 15),
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(getEligibilitySchema),
    RedemptionController.getRedemptionEligibility,
    responseValidationMiddleware()
  )

// POST /redemption/request - Initiate redemption
redemptionRoutes
  .route('/request')
  .post(
    rateLimiterMiddleware(5, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(initiateRedemptionSchema),
    RedemptionController.initiateRedemption,
    responseValidationMiddleware()
  )

export default redemptionRoutes
