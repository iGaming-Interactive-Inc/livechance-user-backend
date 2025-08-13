import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import VegasSoftwareController from '../../../controllers/vegasSoftware.controller'
import vegasSoftwareHashValidationMiddleware from '../../../middlewares/vegasSoftwareHashValidation.middleware'

const vegasSoftwareRoutes = express.Router()

/**
 * Vegas Software Wallet Integration Routes
 * 
 * These routes handle all wallet callback requests and game launch requests
 * from Vegas Software game aggregator. All wallet requests must include 
 * proper hash validation for security.
 */

// Health check endpoint
vegasSoftwareRoutes
  .route('/health')
  .get(
    contextMiddleware(false),
    VegasSoftwareController.healthCheck
  )

// Login/Get Player Details API
vegasSoftwareRoutes
  .route('/login')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    vegasSoftwareHashValidationMiddleware('login'),
    VegasSoftwareController.login,
    responseValidationMiddleware()
  )

// Get Balance API
vegasSoftwareRoutes
  .route('/get_balance')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    vegasSoftwareHashValidationMiddleware('balance'),
    VegasSoftwareController.getBalance,
    responseValidationMiddleware()
  )

// Debit/Bet API
vegasSoftwareRoutes
  .route('/debit')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    vegasSoftwareHashValidationMiddleware('debit'),
    VegasSoftwareController.debit,
    responseValidationMiddleware()
  )

// Credit/Win API
vegasSoftwareRoutes
  .route('/credit')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    vegasSoftwareHashValidationMiddleware('credit'),
    VegasSoftwareController.credit,
    responseValidationMiddleware()
  )

// Refund/Cancel API
vegasSoftwareRoutes
  .route('/refund')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    vegasSoftwareHashValidationMiddleware('refund'),
    VegasSoftwareController.refund,
    responseValidationMiddleware()
  )

// Game Launch API
vegasSoftwareRoutes
  .route('/launch-game')
  .post(
    contextMiddleware(true), // Requires player authentication
    requestValidationMiddleware(),
    VegasSoftwareController.launchGame,
    responseValidationMiddleware()
  )

export default vegasSoftwareRoutes
