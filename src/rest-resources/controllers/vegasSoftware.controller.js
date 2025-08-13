import VegasLoginCallbackService from '../../services/vegasSoftware/vegasLoginCallback.service'
import VegasGetBalanceCallbackService from '../../services/vegasSoftware/vegasGetBalanceCallback.service'
import VegasDebitCallbackService from '../../services/vegasSoftware/vegasDebitCallback.service'
import VegasCreditCallbackService from '../../services/vegasSoftware/vegasCreditCallback.service'
import VegasRefundCallbackService from '../../services/vegasSoftware/vegasRefundCallback.service'
import VegasGameLaunchService from '../../services/vegasSoftware/vegasGameLaunch.service'
import { sendResponse } from '../../helpers/response.helpers'

/**
 * Vegas Software Controller for handling all wallet callback requests
 * and game launch requests from Vegas Software game aggregator
 *
 * @export
 * @class VegasSoftwareController
 */
export default class VegasSoftwareController {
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
      
      const { result, successful, errors } = await VegasLoginCallbackService.execute(req.body, req.context)
      
      if (successful) {
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } else {
        // Handle validation errors
        res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Hash Validation failed'
        })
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
      
      const { result, successful, errors } = await VegasGetBalanceCallbackService.execute(req.body, req.context)
      
      if (successful) {
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } else {
        // Handle validation errors
        res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Hash Validation failed'
        })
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
      
      const { result, successful, errors } = await VegasDebitCallbackService.execute(req.body, req.context)
      
      if (successful) {
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } else {
        // Handle specific error cases
        if (errors && errors.length > 0) {
          const error = errors[0]
          
          if (error.type === 'InsufficientBalanceError') {
            res.status(400).json({
              error: true,
              code: 6001,
              message: 'InsufficientBalance',
              detail: 'Insufficient Balance'
            })
          } else if (error.type === 'InvalidHashError') {
            res.status(400).json({
              error: true,
              code: 5011,
              message: 'InvalidHash',
              detail: 'Hash Validation failed'
            })
          } else {
            res.status(400).json({
              error: true,
              code: 5000,
              message: 'InvalidRequest',
              detail: error.message || 'Invalid request'
            })
          }
        } else {
          res.status(400).json({
            error: true,
            code: 5000,
            message: 'InvalidRequest',
            detail: 'Invalid request'
          })
        }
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
      
      const { result, successful, errors } = await VegasCreditCallbackService.execute(req.body, req.context)
      
      if (successful) {
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } else {
        // Handle validation errors
        if (errors && errors.length > 0) {
          const error = errors[0]
          
          if (error.type === 'InvalidHashError') {
            res.status(400).json({
              error: true,
              code: 5011,
              message: 'InvalidHash',
              detail: 'Hash Validation failed'
            })
          } else {
            res.status(400).json({
              error: true,
              code: 5000,
              message: 'InvalidRequest',
              detail: error.message || 'Invalid request'
            })
          }
        } else {
          res.status(400).json({
            error: true,
            code: 5000,
            message: 'InvalidRequest',
            detail: 'Invalid request'
          })
        }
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
      
      const { result, successful, errors } = await VegasRefundCallbackService.execute(req.body, req.context)
      
      if (successful) {
        sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
      } else {
        // Handle specific error cases
        if (errors && errors.length > 0) {
          const error = errors[0]
          
          if (error.type === 'AlreadyRefundedError') {
            res.status(400).json({
              error: true,
              code: 6007,
              message: 'AlreadyRefunded',
              detail: 'Already Refunded'
            })
          } else if (error.type === 'InvalidHashError') {
            res.status(400).json({
              error: true,
              code: 5011,
              message: 'InvalidHash',
              detail: 'Hash Validation failed'
            })
          } else {
            res.status(400).json({
              error: true,
              code: 5000,
              message: 'InvalidRequest',
              detail: error.message || 'Invalid request'
            })
          }
        } else {
          res.status(400).json({
            error: true,
            code: 5000,
            message: 'InvalidRequest',
            detail: 'Invalid request'
          })
        }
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
          message: 'Game ID is required'
        })
      }

      // Check if this is a Vegas Software game
      if (gameId.startsWith('vegas_') || gameId.includes('vegassoftware')) {
        // Use Vegas Software game launch service
        const { result, successful, errors } = await VegasGameLaunchService.execute({
          gameCode: gameId,
          funMode: amountType === 'demo',
          device: platform || 'desktop',
          lang: language || 'en'
        }, req.context)

        if (successful) {
          sendResponse({ req, res, next }, { 
            result, 
            successful, 
            serviceErrors: errors 
          })
        } else {
          res.status(400).json({
            error: true,
            message: 'Game launch failed',
            details: errors
          })
        }
      } else {
        // Handle other game providers (placeholder for future implementation)
        res.status(400).json({
          error: true,
          message: 'Game provider not supported yet',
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
      res.status(200).json({
        status: 'ok',
        service: 'Vegas Software Integration',
        timestamp: new Date().toISOString(),
        endpoints: [
          'POST /vegas-software/login',
          'POST /vegas-software/get_balance',
          'POST /vegas-software/debit',
          'POST /vegas-software/credit',
          'POST /vegas-software/refund',
          'POST /vegas-software/launch-game'
        ]
      })
    } catch (error) {
      console.error('Error in Vegas Software health check:', error)
      next(error)
    }
  }
}
