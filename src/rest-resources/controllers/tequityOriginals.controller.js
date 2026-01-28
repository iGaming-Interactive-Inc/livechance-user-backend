import TequityAuthenticateService from '../../services/tequityOriginals/tequityAuthenticate.service'
import TequityBalanceService from '../../services/tequityOriginals/tequityBalance.service'
import TequityTransactionService from '../../services/tequityOriginals/tequityTransaction.service'
import TequityCancelService from '../../services/tequityOriginals/tequityCancel.service'
import TequityGameLaunchService from '../../services/tequityOriginals/tequityGameLaunch.service'
import { formatTequityError, getTequityErrorTypeByCode } from '../../libs/tequityOriginalsErrorTypes'
import TequityAllGamesService from '../../services/tequityOriginals/tequityAllGames.service'
import { sendResponse } from '../../helpers/response.helpers'

/**
 * Tequity Originals Controller for handling all wallet callback requests
 * from Tequity Originals game provider
 *
 * @export
 * @class TequityOriginalsController
 */
export default class TequityOriginalsController {
  /**
   * Helper method to map service error types to Tequity error responses
   * @param {string} errorType - The error type from service
   * @returns {object} The corresponding Tequity error response
   */
  static mapErrorTypeToTequityResponse (errorType) {
    const errorTypeMap = {
      // Authorization errors
      TequityPlayerUnauthorized: { code: 'PLAYER_UNAUTHORIZED', message: 'Could not authorize the player' },
      TequityServerUnauthorized: { code: 'SERVER_UNAUTHORIZED', message: 'Could not authorize the server' },
      TequitySessionExpired: { code: 'SESSION_EXPIRED', message: 'Player session has expired' },
      TequityInvalidSessionKey: { code: 'PLAYER_UNAUTHORIZED', message: 'Invalid or expired session key' },
      TequityInvalidHMAC: { code: 'SERVER_UNAUTHORIZED', message: 'Invalid HMAC signature' },

      // Balance and transaction errors
      TequityInsufficientFunds: { code: 'INSUFFICIENT_FUNDS', message: 'Not enough money to make withdrawal' },
      TequityTransactionNotFound: { code: 'TRANSACTION_NOT_FOUND', message: 'Transaction does not exist' },
      TequityTransactionFailed: { code: 'TRANSACTION_FAILED', message: 'Transaction was not processed' },

      // Limit errors
      TequityLossLimit: { code: 'LOSS_LIMIT', message: 'Loss limit has been exceeded' },

      // Player errors
      TequityPlayerNotFound: { code: 'PLAYER_UNAUTHORIZED', message: 'Player not found' },

      // Game errors
      TequityGameNotFound: { code: 'TRANSACTION_FAILED', message: 'Game not found' },
      TequityGameDisabled: { code: 'TRANSACTION_FAILED', message: 'Game is disabled' },

      // Transaction specific errors
      TequityDuplicateTransaction: null, // This is handled separately (success case)
      TequityRoundFinished: { code: 'TRANSACTION_FAILED', message: 'Round already finished' },
      TequityCancelledTransactionReuse: { code: 'TRANSACTION_FAILED', message: 'Transaction ID was previously cancelled' },
      TequityCannotCancelDeposit: { code: 'TRANSACTION_FAILED', message: 'Deposits cannot be cancelled' },

      // Generic errors
      TequityUnknownError: { code: 'UNKNOWN', message: 'Unknown error occurred' },
      TequityInvalidRequest: { code: 'TRANSACTION_FAILED', message: 'Invalid request data' }
    }

    const errorResponse = errorTypeMap[errorType]
    if (!errorResponse) {
      return { code: 'UNKNOWN', message: 'Unknown error occurred' }
    }

    return errorResponse
  }

  /**
   * Helper method to get HTTP status code from Tequity error code
   * @param {string} errorCode - Tequity error code
   * @returns {number} HTTP status code
   */
  static getStatusCodeFromErrorCode (errorCode) {
    const statusCodeMap = {
      PLAYER_UNAUTHORIZED: 401,
      SERVER_UNAUTHORIZED: 401,
      SESSION_EXPIRED: 401,
      INSUFFICIENT_FUNDS: 400,
      TRANSACTION_NOT_FOUND: 404,
      TRANSACTION_FAILED: 400,
      LOSS_LIMIT: 400,
      UNKNOWN: 500
    }

    return statusCodeMap[errorCode] || 400
  }

  /**
   * Helper method to handle Tequity Originals errors consistently
   * @param {object} res - Response object
   * @param {object} serviceResult - The service result object from ServiceBase.execute()
   * @param {number} defaultStatusCode - Default HTTP status code
   */
  static handleTequityErrors (res, serviceResult, defaultStatusCode = 400) {
    const errors = serviceResult?.errors || {}

    // The errors object has service name as keys
    const serviceNames = Object.keys(errors)

    if (serviceNames.length > 0) {
      const serviceName = serviceNames[0]
      const serviceErrors = errors[serviceName] || {}

      const errorKeys = Object.keys(serviceErrors)
      if (errorKeys.length > 0) {
        const errorKey = errorKeys[0]
        const errorMessage = serviceErrors[errorKey]

        const errorResponse = TequityOriginalsController.mapErrorTypeToTequityResponse(errorKey)
        const statusCode = TequityOriginalsController.getStatusCodeFromErrorCode(errorResponse.code)

        return res.status(statusCode).json({
          error: {
            code: errorResponse.code,
            message: errorMessage || errorResponse.message
          }
        })
      }
    }

    // Default fallback
    res.status(defaultStatusCode).json({
      error: {
        code: 'UNKNOWN',
        message: 'An error occurred while processing the request'
      }
    })
  }

  /**
   * Controller method to handle /authenticate endpoint
   * Authenticates a player and starts a new session
   *
   * @static
   * @param {object} req - Request object containing operator, key, wallet, provider, game
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof TequityOriginalsController
   */
  static async authenticate (req, res, next) {
    try {
      console.log('[Tequity] Authenticate request:', req.body)

      const serviceResult = await TequityAuthenticateService.execute(req.body, req.context)

      if (serviceResult.successful) {
        console.log('[Tequity] Authentication successful:', serviceResult.result)
        res.status(200).json(serviceResult.result)
      } else {
        console.error('[Tequity] Authentication failed:', serviceResult.errors)
        TequityOriginalsController.handleTequityErrors(res, serviceResult, 401)
      }
    } catch (error) {
      console.error('[Tequity] Error in authenticate:', error)
      res.status(500).json({
        error: {
          code: 'UNKNOWN',
          message: 'Internal server error occurred'
        }
      })
    }
  }

  /**
   * Controller method to handle /balance endpoint
   * Fetches player's current balance
   *
   * @static
   * @param {object} req - Request object containing nativeId, game, provider
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof TequityOriginalsController
   */
  static async balance (req, res, next) {
    try {
      console.log('[Tequity] Balance request:', req.body)

      // Extract token from Authorization header
      const authHeader = req.headers.authorization
      const token = authHeader ? authHeader.replace('Bearer ', '') : null

      // Add token to context
      const context = {
        ...req.context,
        authToken: token
      }

      const serviceResult = await TequityBalanceService.execute(req.body, context)

      if (serviceResult.successful) {
        console.log('[Tequity] Balance retrieved:', serviceResult.result)
        res.status(200).json(serviceResult.result)
      } else {
        console.error('[Tequity] Balance retrieval failed:', serviceResult.errors)
        TequityOriginalsController.handleTequityErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('[Tequity] Error in balance:', error)
      res.status(500).json({
        error: {
          code: 'UNKNOWN',
          message: 'Internal server error occurred'
        }
      })
    }
  }

  /**
   * Controller method to handle /transaction endpoint
   * Processes withdrawals (bet) and deposits (win)
   *
   * @static
   * @param {object} req - Request object containing transaction data
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof TequityOriginalsController
   */
  static async transaction (req, res, next) {
    try {
      console.log('[Tequity] Transaction request:', req.body)

      // Extract token from Authorization header
      const authHeader = req.headers.authorization
      const token = authHeader ? authHeader.replace('Bearer ', '') : null

      // Add token to context
      const context = {
        ...req.context,
        authToken: token
      }

      const { result, successful, errors } = await TequityTransactionService.execute(req.body, context)

      if (successful) {
        console.log('[Tequity] Transaction processed:', result)
        // Use sendResponse to set res.payload and commit transaction
        res.payload = { data: result, errors: [] }
        return res.status(200).json(result)
      } else {
        console.error('[Tequity] Transaction failed:', errors)
        TequityOriginalsController.handleTequityErrors(res, { errors }, 400)
      }
    } catch (error) {
      console.error('[Tequity] Error in transaction:', error)
      res.status(500).json({
        error: {
          code: 'UNKNOWN',
          message: 'Internal server error occurred'
        }
      })
    }
  }

  /**
   * Controller method to handle /cancel endpoint
   * Cancels a withdrawal transaction and returns funds
   *
   * @static
   * @param {object} req - Request object containing transactionId, roundId
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof TequityOriginalsController
   */
  static async cancel (req, res, next) {
    try {
      console.log('[Tequity] Cancel request:', req.body)

      // Extract token from Authorization header
      const authHeader = req.headers.authorization
      const token = authHeader ? authHeader.replace('Bearer ', '') : null

      // Add token to context
      const context = {
        ...req.context,
        authToken: token
      }

      const { result, successful, errors } = await TequityCancelService.execute(req.body, context)

      if (successful) {
        console.log('[Tequity] Cancel processed:', result)
        // Use sendResponse to set res.payload and commit transaction
        res.payload = { data: result, errors: [] }
        return res.status(200).json(result)
      } else {
        console.error('[Tequity] Cancel failed:', errors)
        TequityOriginalsController.handleTequityErrors(res, { errors }, 400)
      }
    } catch (error) {
      console.error('[Tequity] Error in cancel:', error)
      res.status(500).json({
        error: {
          code: 'UNKNOWN',
          message: 'Internal server error occurred'
        }
      })
    }
  }

  /**
   * Controller method to handle game launch
   * Generates launch URL for Tequity Originals games
   *
   * @static
   * @param {object} req - Request object containing gameCode, currency, funMode
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof TequityOriginalsController
   */
  static async launchGame (req, res, next) {
    try {
      console.log('[Tequity] Game launch request:', req.body)

      const serviceResult = await TequityGameLaunchService.execute(req.body, req.context)

      if (serviceResult.successful) {
        console.log('[Tequity] Game launch successful')
        res.status(200).json({
          successful: true,
          data: serviceResult.result
        })
      } else {
        console.error('[Tequity] Game launch failed:', serviceResult.errors)
        res.status(400).json({
          successful: false,
          errors: serviceResult.errors
        })
      }
    } catch (error) {
      console.error('[Tequity] Error in launchGame:', error)
      res.status(500).json({
        successful: false,
        error: 'Internal server error occurred'
      })
    }
  }

  static async listGames (req, res, next) {
      try {
        const { result, successful, errors } = await TequityAllGamesService.execute(req.query, req.context)
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } catch (error) {
        next(error)
      }
    }
}
