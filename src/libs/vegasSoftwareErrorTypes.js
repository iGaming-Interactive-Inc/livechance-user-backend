import { StatusCodes } from 'http-status-codes'

/**
 * Vegas Software Error Types
 * Based on Vegas Software API documentation v13.2-13.3
 * 
 * Error Response Format:
 * {
 *   error: true,
 *   code: <error_code>,
 *   message: <error_message>,
 *   details: <error_details>
 * }
 */

// Session and Authentication Errors
export const VegasInvalidSessionErrorType = {
  name: 'VegasInvalidSession',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Invalid Session',
  errorCode: 5000,
  vegasMessage: 'InvalidSession',
  vegasDetails: 'Invalid Session'
}

export const VegasInvalidAPIKeyErrorType = {
  name: 'VegasInvalidAPIKey',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Invalid API Key',
  errorCode: 1000,
  vegasMessage: 'InvalidAPIKey',
  vegasDetails: 'Invalid API Key'
}

export const VegasOperatorDisabledErrorType = {
  name: 'VegasOperatorDisabled',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Operator is Disabled',
  errorCode: 1001,
  vegasMessage: 'OperatorDisabled',
  vegasDetails: 'Operator is Disabled'
}

export const VegasSiteDisabledErrorType = {
  name: 'VegasSiteDisabled',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Operator site is disabled',
  errorCode: 1002,
  vegasMessage: 'SiteDisabled',
  vegasDetails: 'Operator site is disabled'
}

export const VegasTokenValidateErrorType = {
  name: 'VegasTokenValidateError',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Operator Session validation Error',
  errorCode: 1003,
  vegasMessage: 'TokenValidateError',
  vegasDetails: 'Operator Session validation Error'
}

// Game Related Errors
export const VegasGameNotFoundErrorType = {
  name: 'VegasGameNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Game Not Found',
  errorCode: 1004,
  vegasMessage: 'GameNotFound',
  vegasDetails: 'Game Not Found'
}

export const VegasGameLaunchErrorType = {
  name: 'VegasGameLaunchError',
  statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  isOperational: true,
  description: 'Game Launch Error',
  errorCode: 1005,
  vegasMessage: 'GameLaunchError',
  vegasDetails: 'Game Launch Error'
}

export const VegasTechnicalErrorType = {
  name: 'VegasTechnicalError',
  statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  isOperational: false,
  description: 'Technical Error',
  errorCode: 1006,
  vegasMessage: 'TechnicalError',
  vegasDetails: 'Technical Error'
}

// Transaction Related Errors
export const VegasUnknownTransactionErrorType = {
  name: 'VegasUnknownTransaction',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Unknown Transaction',
  errorCode: 6006,
  vegasMessage: 'UnknownTransaction',
  vegasDetails: 'Unknown Transaction'
}

export const VegasAlreadyRefundedErrorType = {
  name: 'VegasAlreadyRefunded',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Already Refunded',
  errorCode: 6007,
  vegasMessage: 'AlreadyRefunded',
  vegasDetails: 'Already Refunded'
}

export const VegasUnknownProviderErrorType = {
  name: 'VegasUnknownProvider',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Unknown Provider',
  errorCode: 6008,
  vegasMessage: 'UnknownProvider',
  vegasDetails: 'Unknown Provider'
}

export const VegasInvalidProviderErrorType = {
  name: 'VegasInvalidProvider',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Provider',
  errorCode: 6009,
  vegasMessage: 'InvalidProvider',
  vegasDetails: 'Invalid Provider'
}

export const VegasUnknownProviderMethodErrorType = {
  name: 'VegasUnknownProviderMethod',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Unknown Provider Method',
  errorCode: 6010,
  vegasMessage: 'UnknowProviderMethod',
  vegasDetails: 'Unknown Provider Method'
}

export const VegasInvalidAccountErrorType = {
  name: 'VegasInvalidAccount',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Account id',
  errorCode: 6011,
  vegasMessage: 'InvalidAccount',
  vegasDetails: 'Invalid Account id'
}

export const VegasInvalidHashErrorType = {
  name: 'VegasInvalidHash',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Hash',
  errorCode: 5011,
  vegasMessage: 'InvalidHash',
  vegasDetails: 'Invalid Hash'
}

export const VegasInsufficientBalanceErrorType = {
  name: 'VegasInsufficientBalance',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Insufficient Balance',
  errorCode: 6001,
  vegasMessage: 'InsufficientBalance',
  vegasDetails: 'Insufficient Balance'
}

// Bonus Related Errors
export const VegasBonusNotFoundErrorType = {
  name: 'VegasBonusNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Bonus Not Found',
  errorCode: 6012,
  vegasMessage: 'BonusNotFound',
  vegasDetails: 'Bonus Not Found'
}

export const VegasBonusEngineDisabledSiteErrorType = {
  name: 'VegasBonusEngineDisabledSite',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Bonus engine disabled for site',
  errorCode: 6031,
  vegasMessage: 'BonusEngineDisabledSite',
  vegasDetails: 'Bonus engine disabled for site'
}

// Configuration and Identity Errors
export const VegasApikeySiteIDMismatchErrorType = {
  name: 'VegasApikeySiteIDMismatch',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'API KEY and Site ID Mismatch',
  errorCode: 6031,
  vegasMessage: 'ApikeySiteIDMismatch',
  vegasDetails: 'API KEY and Site ID Mismatch'
}

export const VegasIdentityNotFoundErrorType = {
  name: 'VegasIdentityNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Identity details not found',
  errorCode: 6032,
  vegasMessage: 'IdentityNotFound',
  vegasDetails: 'Identity details not found'
}

export const VegasInvalidPromospinIdErrorType = {
  name: 'VegasInvalidPromospinId',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Promospin id is Expired/Invalid',
  errorCode: 6040,
  vegasMessage: 'InvalidPromospinId',
  vegasDetails: 'Promospin id is Expired/Invalid'
}

export const VegasInvalidPlayerIdErrorType = {
  name: 'VegasInvalidPlayerId',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Player Id',
  errorCode: 6042,
  vegasMessage: 'InvalidPlayerId',
  vegasDetails: 'Invalid Player Id'
}

export const VegasInvalidAccountIDErrorType = {
  name: 'VegasInvalidAccountID',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Account details not found',
  errorCode: 5005,
  vegasMessage: 'InvalidAccountID',
  vegasDetails: 'Account details not found'
}

// Additional error types for specific use cases
export const VegasUserNotFoundErrorType = {
  name: 'VegasUserNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'User not found',
  errorCode: 5005,
  vegasMessage: 'InvalidAccountID',
  vegasDetails: 'User not found'
}

export const VegasWalletNotFoundErrorType = {
  name: 'VegasWalletNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Wallet not found',
  errorCode: 6011,
  vegasMessage: 'InvalidAccount',
  vegasDetails: 'Wallet not found for specified currency'
}

// Generic Vegas Error for unknown cases
export const VegasGenericErrorType = {
  name: 'VegasGenericError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Vegas Software Error',
  errorCode: 5000,
  vegasMessage: 'TechnicalError',
  vegasDetails: 'An error occurred while processing the request'
}

// Helper function to get Vegas error response format
export const formatVegasErrorResponse = (errorType) => {
  return {
    error: true,
    code: errorType.errorCode,
    message: errorType.vegasMessage,
    details: errorType.vegasDetails
  }
}

// Helper function to find error type by code
export const findVegasErrorTypeByCode = (code) => {
  const allErrorTypes = [
    VegasInvalidSessionErrorType,
    VegasInvalidAPIKeyErrorType,
    VegasOperatorDisabledErrorType,
    VegasSiteDisabledErrorType,
    VegasTokenValidateErrorType,
    VegasGameNotFoundErrorType,
    VegasGameLaunchErrorType,
    VegasTechnicalErrorType,
    VegasUnknownTransactionErrorType,
    VegasAlreadyRefundedErrorType,
    VegasUnknownProviderErrorType,
    VegasInvalidProviderErrorType,
    VegasUnknownProviderMethodErrorType,
    VegasInvalidAccountErrorType,
    VegasInvalidHashErrorType,
    VegasInsufficientBalanceErrorType,
    VegasBonusNotFoundErrorType,
    VegasBonusEngineDisabledSiteErrorType,
    VegasApikeySiteIDMismatchErrorType,
    VegasIdentityNotFoundErrorType,
    VegasInvalidPromospinIdErrorType,
    VegasInvalidPlayerIdErrorType,
    VegasInvalidAccountIDErrorType,
    VegasUserNotFoundErrorType,
    VegasWalletNotFoundErrorType
  ]
  
  return allErrorTypes.find(errorType => errorType.errorCode === code) || VegasGenericErrorType
}
