import { StatusCodes } from 'http-status-codes'

/**
 * Tequity Originals Error Types
 * Based on Tequity Originals Wallet Integration Documentation
 *
 * Error Response Format:
 * {
 *   error: {
 *     message: <error_message>,
 *     code: <error_code>
 *   }
 * }
 */

// Authorization Errors
export const TequityPlayerUnauthorizedErrorType = {
  name: 'TequityPlayerUnauthorized',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Could not authorize the player (Authorization header mismatch)',
  errorCode: 7001,
  tequityCode: 'PLAYER_UNAUTHORIZED',
  tequityMessage: 'Could not authorize the player'
}

export const TequityServerUnauthorizedErrorType = {
  name: 'TequityServerUnauthorized',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Could not authorize the server',
  errorCode: 7002,
  tequityCode: 'SERVER_UNAUTHORIZED',
  tequityMessage: 'Could not authorize the server'
}

export const TequitySessionExpiredErrorType = {
  name: 'TequitySessionExpired',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Player session has expired',
  errorCode: 7003,
  tequityCode: 'SESSION_EXPIRED',
  tequityMessage: 'Player session has expired'
}

// Balance and Transaction Errors
export const TequityInsufficientFundsErrorType = {
  name: 'TequityInsufficientFunds',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Not enough money to make withdrawal',
  errorCode: 7004,
  tequityCode: 'INSUFFICIENT_FUNDS',
  tequityMessage: 'Not enough money to make withdrawal'
}

export const TequityTransactionNotFoundErrorType = {
  name: 'TequityTransactionNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Transaction you are trying to cancel does not exist',
  errorCode: 7005,
  tequityCode: 'TRANSACTION_NOT_FOUND',
  tequityMessage: 'Transaction does not exist'
}

export const TequityTransactionFailedErrorType = {
  name: 'TequityTransactionFailed',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Transaction was not processed',
  errorCode: 7006,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Transaction was not processed'
}

// Limit Errors
export const TequityLossLimitErrorType = {
  name: 'TequityLossLimit',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Loss limit has been exceeded',
  errorCode: 7007,
  tequityCode: 'LOSS_LIMIT',
  tequityMessage: 'Loss limit has been exceeded'
}

// Generic Errors
export const TequityUnknownErrorType = {
  name: 'TequityUnknownError',
  statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  isOperational: false,
  description: 'Unknown error occurred',
  errorCode: 7008,
  tequityCode: 'UNKNOWN',
  tequityMessage: 'Unknown error occurred'
}

// Request Validation Errors
export const TequityInvalidRequestErrorType = {
  name: 'TequityInvalidRequest',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid request data',
  errorCode: 7009,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Invalid request data'
}

export const TequityInvalidHMACErrorType = {
  name: 'TequityInvalidHMAC',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Invalid HMAC signature',
  errorCode: 7010,
  tequityCode: 'SERVER_UNAUTHORIZED',
  tequityMessage: 'Invalid HMAC signature'
}

// Player Errors
export const TequityPlayerNotFoundErrorType = {
  name: 'TequityPlayerNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Player not found',
  errorCode: 7011,
  tequityCode: 'PLAYER_UNAUTHORIZED',
  tequityMessage: 'Player not found'
}

export const TequityInvalidSessionKeyErrorType = {
  name: 'TequityInvalidSessionKey',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Invalid or expired session key',
  errorCode: 7012,
  tequityCode: 'SESSION_EXPIRED',
  tequityMessage: 'Invalid or expired session key'
}

// Game Errors
export const TequityGameNotFoundErrorType = {
  name: 'TequityGameNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Game not found',
  errorCode: 7013,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Game not found'
}

export const TequityGameDisabledErrorType = {
  name: 'TequityGameDisabled',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Game is disabled',
  errorCode: 7014,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Game is disabled'
}

// Duplicate Transaction Error
export const TequityDuplicateTransactionErrorType = {
  name: 'TequityDuplicateTransaction',
  statusCode: StatusCodes.OK,
  isOperational: true,
  description: 'Transaction already processed (idempotent response)',
  errorCode: 7015,
  tequityCode: null, // No error code for idempotent success
  tequityMessage: 'Transaction already processed'
}

// Round Finished Error
export const TequityRoundFinishedErrorType = {
  name: 'TequityRoundFinished',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Cannot accept transaction - round already finished',
  errorCode: 7016,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Round already finished'
}

// Cancelled Transaction Reuse Error
export const TequityCancelledTransactionReuseErrorType = {
  name: 'TequityCancelledTransactionReuse',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Cannot create new transaction with cancelled transaction ID',
  errorCode: 7017,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Transaction ID was previously cancelled and cannot be reused'
}

// Cannot Cancel Deposit Error
export const TequityCannotCancelDepositErrorType = {
  name: 'TequityCannotCancelDeposit',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Deposits cannot be cancelled',
  errorCode: 7018,
  tequityCode: 'TRANSACTION_FAILED',
  tequityMessage: 'Deposits cannot be cancelled'
}

/**
 * Helper function to format Tequity error response
 * @param {Object} errorType - Error type object
 * @param {string} customMessage - Optional custom message
 * @returns {Object} Formatted error response
 */
export const formatTequityError = (errorType, customMessage = null) => {
  return {
    error: {
      code: errorType.tequityCode || 'UNKNOWN',
      message: customMessage || errorType.tequityMessage || errorType.description
    }
  }
}

/**
 * Helper function to get error type by Tequity code
 * @param {string} code - Tequity error code
 * @returns {Object} Error type object
 */
export const getTequityErrorTypeByCode = (code) => {
  const errorMap = {
    PLAYER_UNAUTHORIZED: TequityPlayerUnauthorizedErrorType,
    SERVER_UNAUTHORIZED: TequityServerUnauthorizedErrorType,
    SESSION_EXPIRED: TequitySessionExpiredErrorType,
    INSUFFICIENT_FUNDS: TequityInsufficientFundsErrorType,
    TRANSACTION_NOT_FOUND: TequityTransactionNotFoundErrorType,
    TRANSACTION_FAILED: TequityTransactionFailedErrorType,
    LOSS_LIMIT: TequityLossLimitErrorType,
    UNKNOWN: TequityUnknownErrorType
  }

  return errorMap[code] || TequityUnknownErrorType
}
