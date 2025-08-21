import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import VegasSoftwareController from '../../../controllers/vegasSoftware.controller'
import vegasSoftwareHashValidationMiddleware from '../../../middlewares/vegasSoftwareHashValidation.middleware'

const vegasSoftwareRoutes = express.Router()

const loginSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      session_id: { type: 'string' },
      hash_key: { type: 'string' }
    },
    required: ['session_id', 'hash_key']
  }
}

const getBalanceSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      session_id: { type: 'string' },
      hash_key: { type: 'string' },
      account_id: { type: 'string' },
      game_config_id: { type: 'number' }
    },
    required: ['session_id', 'hash_key', 'account_id', 'game_config_id']
  }
}

const debitSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      account_id: { type: 'string' },
      session_id: { type: 'string' },
      game_id: { type: 'number' },
      game_transaction_id: { type: 'string' },
      value: { type: 'string', pattern: '^[0-9]+(\\.[0-9]+)?$' },
      game_round_id: { type: 'string' },
      game_type: { type: 'string' },
      note: { type: 'string' },
      game_provider: { type: 'string' },
      amount_type: { type: 'string' },
      context: { type: 'object' },
      hash_key: { type: 'string' },
    },
    required: ['session_id', 'hash_key', 'account_id', 'value', 'game_round_id', 'game_transaction_id']
  }
}

const creditSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      account_id: { type: 'string' },
      session_id: { type: 'string' },
      game_transaction_id: { type: 'string' },
      value: { type: 'string', pattern: '^[0-9]+(\\.[0-9]+)?$' },
      game_round_id: { type: 'string' },
      game_id: { type: 'number' },
      game_type: { type: 'string' },
      note: { type: 'string' },
      game_provider: { type: 'string' },
      context: { type: 'object' },
      hash_key: { type: 'string' },
      round_end: { type: 'boolean' },
    },
    required: ['session_id', 'hash_key', 'account_id', 'value', 'game_round_id', 'game_transaction_id']
  }
}


const refundSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      account_id: { type: 'string' },
      session_id: { type: 'string' },
      value: { type: 'string', pattern: '^[0-9]+(\\.[0-9]+)?$' },
      game_round_id: { type: 'string' },
      transaction_id: { type: 'string' },
      game_transaction_id: { type: 'string' },
      game_id: { type: 'number' },
      game_type: { type: 'string' },
      note: { type: 'string' },
      game_provider: { type: 'string' },
      already_closed_round: { type: 'boolean' },
      hash_key: { type: 'string' },
    },
    required: ['session_id', 'hash_key', 'account_id', 'value', 'game_round_id', 'game_transaction_id']
  }
}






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
    requestValidationMiddleware(loginSchemas),
    vegasSoftwareHashValidationMiddleware('login'),
    VegasSoftwareController.login,
    responseValidationMiddleware()
  )

// Get Balance API
vegasSoftwareRoutes
  .route('/get_balance')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(getBalanceSchemas),
    vegasSoftwareHashValidationMiddleware('balance'),
    VegasSoftwareController.getBalance,
    responseValidationMiddleware()
  )

// Debit/Bet API
vegasSoftwareRoutes
  .route('/debit')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(debitSchemas),
    vegasSoftwareHashValidationMiddleware('debit'),
    VegasSoftwareController.debit,
    responseValidationMiddleware()
  )

// Credit/Win API
vegasSoftwareRoutes
  .route('/credit')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(creditSchemas),
    vegasSoftwareHashValidationMiddleware('credit'),
    VegasSoftwareController.credit,
    responseValidationMiddleware()
  )

// Refund/Cancel API
vegasSoftwareRoutes
  .route('/refund')
  .post(
    contextMiddleware(false),
    requestValidationMiddleware(refundSchemas),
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
