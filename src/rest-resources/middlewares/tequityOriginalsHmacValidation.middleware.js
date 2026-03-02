import { validateTequityRequest, extractHmacFromHeader } from '../../utils/tequityHmacValidation.utils'
import { formatTequityError, TequityServerUnauthorizedErrorType } from '../../libs/tequityOriginalsErrorTypes'

/**
 * Tequity Originals HMAC-SHA256 Validation Middleware
 *
 * This middleware validates the X-Server-Authorization header in all Tequity Originals
 * API requests to ensure request authenticity and prevent tampering.
 *
 * Authorization header format: HMAC-SHA256 signature or just signature
 * The signature is generated using: echo -n $MESSAGE | openssl dgst -sha256 -hmac $SECRET_KEY -hex
 *
 * @returns {function} - Express middleware function
 */
export default function tequityOriginalsHmacValidationMiddleware () {
  return async (req, res, next) => {
    try {
      // Check if X-Server-Authorization header is present
      const authHeader = req.headers['x-server-authorization']
      if (!authHeader) {
        return res.status(401).json(
          formatTequityError(
            TequityServerUnauthorizedErrorType,
            'Missing X-Server-Authorization header'
          )
        )
      }

      // Extract HMAC from header
      const receivedHmac = extractHmacFromHeader(authHeader)
      if (!receivedHmac) {
        return res.status(401).json(
          formatTequityError(
            TequityServerUnauthorizedErrorType,
            'Invalid X-Server-Authorization header format'
          )
        )
      }

      // Validate HMAC signature
      const isValidHmac = validateTequityRequest(req)

      if (!isValidHmac) {
        return res.status(401).json(
          formatTequityError(
            TequityServerUnauthorizedErrorType,
            'Invalid HMAC signature'
          )
        )
      }

      next()
    } catch (error) {
      return res.status(500).json(
        formatTequityError(
          TequityServerUnauthorizedErrorType,
          'Internal server error during HMAC validation'
        )
      )
    }
  }
}

/**
 * Optional HMAC validation middleware (for endpoints that may or may not require HMAC)
 * If HMAC is provided, it validates it. If not provided, it passes through.
 *
 * @returns {function} - Express middleware function
 */
export function optionalTequityHmacValidationMiddleware () {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers['x-server-authorization']

      // If no auth header, skip validation
      if (!authHeader) {
        return next()
      }

      // If header exists, validate it
      const isValidHmac = validateTequityRequest(req)

      if (!isValidHmac) {
        return res.status(401).json(
          formatTequityError(
            TequityServerUnauthorizedErrorType,
            'Invalid HMAC signature'
          )
        )
      }

      next()
    } catch (error) {
      return res.status(500).json(
        formatTequityError(
          TequityServerUnauthorizedErrorType,
          'Internal server error during HMAC validation'
        )
      )
    }
  }
}
