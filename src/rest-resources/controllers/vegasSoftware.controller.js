import VegasLoginCallbackService from '../../services/vegasSoftware/vegasLoginCallback.service'
import VegasGetBalanceCallbackService from '../../services/vegasSoftware/vegasGetBalanceCallback.service'
import VegasDebitCallbackService from '../../services/vegasSoftware/vegasDebitCallback.service'
import VegasCreditCallbackService from '../../services/vegasSoftware/vegasCreditCallback.service'
import VegasRefundCallbackService from '../../services/vegasSoftware/vegasRefundCallback.service'
import VegasGameLaunchService from '../../services/vegasSoftware/vegasGameLaunch.service'
import { sendResponse } from '../../helpers/response.helpers'
import { formatVegasErrorResponse, findVegasErrorTypeByCode } from '../../libs/vegasSoftwareErrorTypes'

/**
 * Vegas Software Controller for handling all wallet callback requests
 * and game launch requests from Vegas Software game aggregator
 *
 * @export
 * @class VegasSoftwareController
 */
export default class VegasSoftwareController {
  /**
   * Helper method to map service error types to Vegas error codes
   * @param {string} errorType - The error type from service
   * @returns {number} The corresponding Vegas error code
   */
  static mapErrorTypeToVegasCode(errorType) {
    const errorTypeMap = {
      // Hash validation errors
      'VegasInvalidHash': 5011,
      
      // Session and authentication errors
      'VegasInvalidSession': 5000,
      'VegasInvalidAPIKey': 1000,
      'VegasOperatorDisabled': 1001,
      'VegasSiteDisabled': 1002,
      'VegasTokenValidateError': 1003,
      
      // Account errors
      'VegasInvalidAccount': 6011,
      'VegasInvalidAccountID': 5005,
      'VegasUserNotFound': 5005,
      'VegasWalletNotFound': 6011,
      
      // Game errors
      'VegasGameNotFound': 1004,
      'VegasGameLaunchError': 1005,
      'VegasTechnicalError': 1006,
      
      // Transaction errors
      'VegasUnknownTransaction': 6006,
      'VegasAlreadyRefunded': 6007,
      'VegasUnknownProvider': 6008,
      'VegasInvalidProvider': 6009,
      'VegasUnknownProviderMethod': 6010,
      
      // Balance errors
      'VegasInsufficientBalance': 6001,
      
      // Bonus errors
      'VegasBonusNotFound': 6012,
      'VegasBonusEngineDisabledSite': 6031,
      
      // Configuration errors
      'VegasApikeySiteIDMismatch': 6031,
      'VegasIdentityNotFound': 6032,
      'VegasInvalidPromospinId': 6040,
      'VegasInvalidPlayerId': 6042,
      
      // Legacy error type mappings (for backward compatibility)
      'InvalidHashError': 5011,
      'InvalidSessionError': 5000,
      'AccountMismatchError': 6011,
      'UserNotFoundError': 5005,
      'WalletNotFoundError': 6011,
      'GameNotFoundError': 1004,
      'InsufficientBalanceError': 6001,
      'AlreadyRefundedError': 6007,
      'OriginalTransactionNotFoundError': 6006,
      'SessionExpiredError': 5000,
      'InternalError': 1006
    }
    
    return errorTypeMap[errorType] || 5000
  }

  /**
   * Helper method to handle Vegas Software errors consistently
   * @param {object} res - Response object
   * @param {object} serviceResult - The service result object from ServiceBase.execute()
   * @param {number} defaultStatusCode - Default HTTP status code
   */
  static handleVegasErrors(res, serviceResult, defaultStatusCode = 400) {
    // Extract errors from the service result
    const errors = serviceResult?.errors || {}
    const serviceName = serviceResult?.constructor?.name || 'UnknownService'
    const serviceErrors = errors[serviceName] || {}
    
    if (Object.keys(serviceErrors).length > 0) {
      // Get the first error
      const errorKey = Object.keys(serviceErrors)[0]
      const errorMessage = serviceErrors[errorKey]
      
      const vegasErrorCode = VegasSoftwareController.mapErrorTypeToVegasCode(errorKey)
      const errorType = findVegasErrorTypeByCode(vegasErrorCode)
      const statusCode = errorType.statusCode || defaultStatusCode
      
      const response = formatVegasErrorResponse(errorType)
      res.status(statusCode).json(response)
    } else {
      res.status(defaultStatusCode).json({
        error: true,
        code: 5000,
        message: 'TechnicalError',
        details: 'An error occurred while processing the request'
      })
    }
  }

  /**
   * Controller method to handle login/get player details requests
   *
   * @static
   * @param {object} req - Request object containing session_id and hash_key
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async login (req, res, next) {
    try {
      console.log('Vegas Software Login Request:', req.body)
      
      const serviceResult = await VegasLoginCallbackService.execute(req.body, req.context)
      
      if (serviceResult.successful) {
        sendResponse({ req, res, next }, { result: serviceResult.result, successful: serviceResult.successful, serviceErrors: serviceResult.errors })
      } else {
        VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('Error in Vegas Software login:', error)
      next(error)
    }
  }

  /**
   * Controller method to handle get balance requests
   *
   * @static
   * @param {object} req - Request object containing balance request parameters
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async getBalance (req, res, next) {
    try {
      console.log('Vegas Software Get Balance Request:', req.body)
      
      const serviceResult = await VegasGetBalanceCallbackService.execute(req.body, req.context)
      
      if (serviceResult.successful) {
        sendResponse({ req, res, next }, { result: serviceResult.result, successful: serviceResult.successful, serviceErrors: serviceResult.errors })
      } else {
        VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('Error in Vegas Software get balance:', error)
      next(error)
    }
  }

  /**
   * Controller method to handle debit/bet requests
   *
   * @static
   * @param {object} req - Request object containing debit request parameters
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async debit (req, res, next) {
    try {
      console.log('Vegas Software Debit Request:', req.body)
      
      const serviceResult = await VegasDebitCallbackService.execute(req.body, req.context)
      
      if (serviceResult.successful) {
        sendResponse({ req, res, next }, { result: serviceResult.result, successful: serviceResult.successful, serviceErrors: serviceResult.errors })
      } else {
        VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('Error in Vegas Software debit:', error)
      next(error)
    }
  }

  /**
   * Controller method to handle credit/win requests
   *
   * @static
   * @param {object} req - Request object containing credit request parameters
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async credit (req, res, next) {
    try {
      console.log('Vegas Software Credit Request:', req.body)
      
      const serviceResult = await VegasCreditCallbackService.execute(req.body, req.context)
      
      if (serviceResult.successful) {
        sendResponse({ req, res, next }, { result: serviceResult.result, successful: serviceResult.successful, serviceErrors: serviceResult.errors })
      } else {
        VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('Error in Vegas Software credit:', error)
      next(error)
    }
  }

  /**
   * Controller method to handle refund/cancel requests
   *
   * @static
   * @param {object} req - Request object containing refund request parameters
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async refund (req, res, next) {
    try {
      console.log('Vegas Software Refund Request:', req.body)
      
      const serviceResult = await VegasRefundCallbackService.execute(req.body, req.context)
      
      if (serviceResult.successful) {
        sendResponse({ req, res, next }, { result: serviceResult.result, successful: serviceResult.successful, serviceErrors: serviceResult.errors })
      } else {
        VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
      }
    } catch (error) {
      console.error('Error in Vegas Software refund:', error)
      next(error)
    }
  }

  /**
   * Controller method to handle game launch requests
   *
   * @static
   * @param {object} req - Request object containing game launch parameters
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async launchGame (req, res, next) {
    try {
      console.log('Vegas Software Game Launch Request:', req.body)
      
      const { gameId, amountType, platform, language } = req.body
      
      // Validate required parameters
      if (!gameId) {
        return res.status(400).json({
          error: true,
          code: 1005,
          message: 'GameLaunchError',
          details: 'Game ID is required'
        })
      }

      // Check if this is a Vegas Software game
      if (gameId.startsWith('vegas_') || gameId.includes('vegassoftware')) {
        // Use Vegas Software game launch service
        const serviceResult = await VegasGameLaunchService.execute({
          gameCode: gameId,
          funMode: amountType === 'demo',
          device: platform || 'desktop',
          lang: language || 'en'
        }, req.context)

        if (serviceResult.successful) {
          sendResponse({ req, res, next }, { 
            result: serviceResult.result, 
            successful: serviceResult.successful, 
            serviceErrors: serviceResult.errors 
          })
        } else {
          VegasSoftwareController.handleVegasErrors(res, serviceResult, 400)
        }
      } else {
        // Handle other game providers (placeholder for future implementation)
        res.status(400).json({
          error: true,
          code: 1005,
          message: 'GameLaunchError',
          details: 'Only Vegas Software games are currently supported'
        })
      }
    } catch (error) {
      console.error('Error in Vegas Software game launch:', error)
      next(error)
    }
  }

  /**
   * Health check endpoint for Vegas Software integration
   *
   * @static
   * @param {object} req - Request object
   * @param {object} res - Response object
   * @param {function} next - Next middleware function
   * @memberof VegasSoftwareController
   */
  static async healthCheck (req, res, next) {
    try {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'Vegas Software Integration',
        version: '1.0.0',
        endpoints: [
          'POST /vegas-software/login',
          'POST /vegas-software/refund',
          'POST /vegas-software/get_balance',
          'POST /vegas-software/debit',
          'POST /vegas-software/credit',
          'POST /vegas-software/launch-game'
        ]
      })
    } catch (error) {
      console.error('Error in Vegas Software health check:', error)
      next(error)
    }
  }
}
