import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import { parse } from 'lossless-json'

/**
 * Vegas Software Hash Validation Middleware
 *
 * This middleware validates the hash_key parameter in all Vegas Software
 * API requests to ensure request authenticity and prevent tampering.

 * @param {string} hashType - Type of hash validation to perform
 * @returns {function} - Express middleware function
 */
export default function vegasSoftwareHashValidationMiddleware (hashType) {
  return async (req, res, next) => {
    try {
      console.log(`Validating Vegas Software hash for ${hashType} request`)

      // Check if hash_key is present in request body
      if (!req.body || !req.body.hash_key) {
        console.error('Missing hash_key in request')
        return res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Missing hash_key parameter'
        })
      }

      // const body = parse(req.rawBody) // This is taking rawString as Buffer

      const rawString = req.rawBody.toString('utf8') // Convert Buffer to UTF-8 string
      const body = parse(rawString)

      // Validate hash based on request type
      const isValidHash = validateVegasHashByType(body, hashType)

      if (!isValidHash) {
        console.error(`Hash validation failed for ${hashType} request`)
        console.error('Request body:', req.body)

        return res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Hash validation failed'
        })
      }

      console.log(`Hash validation successful for ${hashType} request`)
      next()
    } catch (error) {
      console.error('Error in Vegas Software hash validation middleware:', error)

      return res.status(500).json({
        error: true,
        code: 5000,
        message: 'InternalError',
        detail: 'Internal server error during hash validation'
      })
    }
  }
}

/**
 * Generic hash validation middleware for cases where hash type is not specified
 * Falls back to standard hash validation
 */
export function genericVegasSoftwareHashValidationMiddleware () {
  return async (req, res, next) => {
    try {
      console.log('Validating Vegas Software hash (generic)')

      // Check if hash_key is present in request body
      if (!req.body || !req.body.hash_key) {
        console.error('Missing hash_key in request')
        return res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Missing hash_key parameter'
        })
      }

      // Use generic hash validation
      const { validateVegasHash } = require('../../utils/vegasHashValidation.utils')
      const isValidHash = validateVegasHash(req.body)

      if (!isValidHash) {
        console.error('Hash validation failed (generic)')
        console.error('Request body:', req.body)

        return res.status(400).json({
          error: true,
          code: 5011,
          message: 'InvalidHash',
          detail: 'Hash validation failed'
        })
      }

      console.log('Hash validation successful (generic)')
      next()
    } catch (error) {
      console.error('Error in generic Vegas Software hash validation middleware:', error)

      return res.status(500).json({
        error: true,
        code: 5000,
        message: 'InternalError',
        detail: 'Internal server error during hash validation'
      })
    }
  }
}
