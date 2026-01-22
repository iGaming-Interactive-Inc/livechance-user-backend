import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import TequityOriginalsController from '../../../controllers/tequityOriginals.controller'
import tequityOriginalsHmacValidationMiddleware from '../../../middlewares/tequityOriginalsHmacValidation.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const tequityOriginalsRoutes = express.Router()

/**
 * Request validation schemas for Tequity Originals endpoints
 */

const authenticateSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      operator: { type: 'string' },
      key: { type: 'string' },
      wallet: { type: 'string' },
      provider: { type: 'string' },
      game: { type: 'string' },
      ip: { type: 'string' },
      channel: { type: 'string', enum: ['desktop', 'mobile'] }
    },
    required: ['operator', 'key']
  }
}

const balanceSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      nativeId: { type: 'string' },
      playerId: { type: 'string' },
      game: { type: 'string' },
      provider: { type: 'string' }
    },
    required: ['nativeId', 'game', 'provider']
  }
}

const transactionSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      nativeId: { type: 'string' },
      playerId: { type: 'string' },
      transactionId: { type: 'string' },
      type: { type: 'string', enum: ['withdraw', 'deposit'] },
      provider: { type: 'string' },
      amount: { type: 'number' },
      jackpotAmount: { type: 'number' },
      game: { type: 'string' },
      roundId: { type: 'string' },
      roundFinished: { type: 'boolean' },
      category: { type: 'string', enum: ['normal', 'side', 'tip', 'promo', 'jackpot'] },
      name: { type: 'string' },
      campaignType: { type: 'string' },
      campaignId: { type: 'string' },
      campaignData: { type: 'object' },
      regulatory: { type: 'object' },
      ip: { type: 'string' },
      currency: { type: 'string' }
    },
    required: ['nativeId', 'transactionId', 'type', 'amount', 'currency']
  }
}

const cancelSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      nativeId: { type: 'string' },
      playerId: { type: 'string' },
      transactionId: { type: 'string' },
      roundId: { type: 'string' }
    },
    required: ['nativeId', 'transactionId', 'roundId']
  }
}

const launchSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      gameCode: { type: 'string' },
      currency: { type: 'string' },
      funMode: { type: 'boolean', default: false },
      lang: { type: 'string' },
      device: { type: 'string', enum: ['desktop', 'mobile'] },
      jurisdiction: { type: 'string' }
    },
    required: ['gameCode', 'currency']
  }
}

/**
 * Tequity Originals Wallet Integration Routes
 *
 * These routes handle all wallet callback requests from Tequity Originals
 * game provider. All endpoints require HMAC-SHA256 validation via
 * X-Server-Authorization header.
 *
 * Base URL: /api/v1/tequity-originals
 */

/**
 * POST /api/v1/tequity-originals/authenticate
 *
 * Authenticates a player and starts a new session
 *
 * Headers:
 * - X-Server-Authorization: HMAC-SHA256 signature
 *
 * Request Body:
 * - operator: Operator ID (string, required)
 * - key: Session initialization key (string, required)
 * - wallet: Wallet name (string, optional)
 * - provider: Provider name (string, optional)
 * - game: Game name (string, optional)
 *
 * Response:
 * - nativeId: Unique player ID
 * - token: Authorization token for subsequent requests
 * - balance: Current player balance
 * - currency: Player currency
 * - brand: Operator brand
 * - nickname: Player nickname
 * - sessionData: Session configuration
 * - campaignTypes: Available promo tools
 */
tequityOriginalsRoutes.post(
  '/authenticate',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(),
  requestValidationMiddleware(authenticateSchemas),
  TequityOriginalsController.authenticate,
  responseValidationMiddleware()
)

/**
 * POST /api/v1/tequity-originals/balance
 *
 * Fetches player's current balance
 *
 * Headers:
 * - Authorization: Bearer <token>
 * - X-Server-Authorization: HMAC-SHA256 signature
 *
 * Request Body:
 * - nativeId: Player ID (string, required)
 * - playerId: Adapter player ID (string, optional)
 * - game: Game name (string, required)
 * - provider: Provider name (string, required)
 *
 * Response:
 * - balance: Current player balance
 */
tequityOriginalsRoutes.post(
  '/balance',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(),
  requestValidationMiddleware(balanceSchemas),
  TequityOriginalsController.balance,
  responseValidationMiddleware()
)

/**
 * PUT /api/v1/tequity-originals/transaction
 * POST /api/v1/tequity-originals/transaction (alternative)
 *
 * Processes withdrawals (bet) and deposits (win) transactions
 * Idempotent: Returns existing transaction if already processed
 *
 * Headers:
 * - Authorization: Bearer <token>
 * - X-Server-Authorization: HMAC-SHA256 signature
 *
 * Request Body:
 * - nativeId: Player ID (string, required)
 * - transactionId: Unique transaction ID (string, required)
 * - type: 'withdraw' or 'deposit' (string, required)
 * - amount: Transaction amount (number, required)
 * - provider: Provider name (string, optional)
 * - game: Game name (string, optional)
 * - roundId: Round ID (string, optional)
 * - roundFinished: Whether round finished (boolean, optional)
 * - category: Transaction category (string, optional)
 * - jackpotAmount: Jackpot amount (number, optional)
 * - campaignType: Promo type (string, optional)
 * - campaignId: Campaign ID (string, optional)
 * - regulatory: Regulatory data (object, optional)
 *
 * Response:
 * - balance: Current player balance after transaction
 */
tequityOriginalsRoutes.put(
  '/transaction',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(true),
  requestValidationMiddleware(transactionSchemas),
  TequityOriginalsController.transaction,
  responseValidationMiddleware()
)

// Alternative POST route for /transaction (for providers that don't support PUT)
tequityOriginalsRoutes.post(
  '/transaction',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(true),
  requestValidationMiddleware(transactionSchemas),
  TequityOriginalsController.transaction,
  responseValidationMiddleware()
)

/**
 * DELETE /api/v1/tequity-originals/cancel
 * POST /api/v1/tequity-originals/cancel (alternative)
 *
 * Cancels a withdrawal transaction and returns funds
 * Idempotent: Returns current balance if already cancelled or doesn't exist
 *
 * Note: Deposits MUST NOT be cancelled
 *
 * Headers:
 * - Authorization: Bearer <token>
 * - X-Server-Authorization: HMAC-SHA256 signature
 *
 * Request Body:
 * - nativeId: Player ID (string, required)
 * - transactionId: Transaction ID to cancel (string, required)
 * - roundId: Round ID (string, required)
 * - playerId: Adapter player ID (string, optional)
 *
 * Response:
 * - balance: Current player balance after cancellation
 */
tequityOriginalsRoutes.delete(
  '/cancel',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(true),
  requestValidationMiddleware(cancelSchemas),
  TequityOriginalsController.cancel,
  responseValidationMiddleware()
)

// Alternative POST route for /cancel (for providers that don't support DELETE)
tequityOriginalsRoutes.post(
  '/cancel',
  tequityOriginalsHmacValidationMiddleware(),
  contextMiddleware(true),
  requestValidationMiddleware(cancelSchemas),
  TequityOriginalsController.cancel,
  responseValidationMiddleware()
)

/**
 * POST /api/v1/tequity-originals/launch
 *
 * Launches a Tequity Originals game
 * Returns launch URL and metadata
 *
 * Headers:
 * - Authorization: Bearer <token> (optional for demo mode)
 *
 * Request Body:
 * - gameCode: Game code (string, required)
 * - currency: Player currency (string, optional)
 * - funMode: Demo mode flag (boolean, optional)
 * - lang: Language code (string, optional)
 * - device: Device type (string, optional)
 * - jurisdiction: Player jurisdiction (string, optional)
 *
 * Response:
 * - launchUrl: Game launch URL
 * - sessionKey: Session key for authentication
 * - gameCode: Game code
 * - currency: Player currency
 * - funMode: Demo mode flag
 * - platform: Device platform
 * - language: Language code
 * - isFavorite: Whether game is in favorites
 */
tequityOriginalsRoutes.post(
  '/launch',
  contextMiddleware(true),
  authenticationMiddleWare,
  requestValidationMiddleware(launchSchemas),
  TequityOriginalsController.launchGame,
  responseValidationMiddleware()
)

tequityOriginalsRoutes.get(
  '/list-games',
  contextMiddleware(true),
  authenticationMiddleWare,
  requestValidationMiddleware(),
  TequityOriginalsController.listGames,
  responseValidationMiddleware()
)

export default tequityOriginalsRoutes
