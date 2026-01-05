import crypto from 'crypto'
import config from '../configs/app.config'

/**
 * Tequity Originals HMAC-SHA256 Validation Utilities
 *
 * This module handles the generation and validation of HMAC signatures
 * for Tequity Originals wallet API callbacks as per their documentation.
 *
 * HMAC generation follows these steps:
 * 1. Get the raw request payload (body) as string
 * 2. Generate HMAC-SHA256 hash using the secret key
 * 3. Return the hash as hexadecimal string
 *
 * Example command: echo -n $MESSAGE | openssl dgst -sha256 -hmac $SECRET_KEY -hex
 */

/**
 * Generates HMAC-SHA256 signature for Tequity Originals API requests
 * @param {string|Object} payload - Request payload (raw string or object)
 * @param {string} secretKey - Secret key for HMAC generation
 * @returns {string} - HMAC-SHA256 hash in hexadecimal format
 */
export const generateTequityHMAC = (payload, secretKey = null) => {
  try {
    // Use provided secret key or fall back to config
    const secret = secretKey || config.get('tequityOriginals.secretKey')

    if (!secret) {
      throw new Error('Tequity Originals secret key not configured')
    }

    // Convert payload to string if it's an object
    const payloadString = typeof payload === 'string'
      ? payload
      : JSON.stringify(payload)

    // Generate HMAC-SHA256 hash
    const hmac = crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex')

    return hmac
  } catch (error) {
    console.error('Error generating Tequity Originals HMAC:', error)
    throw error
  }
}

/**
 * Validates HMAC signature for incoming Tequity Originals callback requests
 * @param {string} receivedHmac - HMAC signature from X-Server-Authorization header
 * @param {string|Object} payload - Request payload
 * @param {string} secretKey - Secret key for validation
 * @returns {boolean} - True if HMAC is valid, false otherwise
 */
export const validateTequityHMAC = (receivedHmac, payload, secretKey = null) => {
  try {
    if (!receivedHmac) {
      console.warn('No HMAC signature provided in X-Server-Authorization header')
      return false
    }

    // Generate expected HMAC
    const expectedHmac = generateTequityHMAC(payload, secretKey)

    // Perform constant-time comparison to prevent timing attacks
    const isValid = crypto.timingSafeEqual(
      Buffer.from(receivedHmac.toLowerCase()),
      Buffer.from(expectedHmac.toLowerCase())
    )

    if (!isValid) {
      console.warn('HMAC validation failed')
      console.warn('Expected HMAC:', expectedHmac)
      console.warn('Received HMAC:', receivedHmac)
    }

    return isValid
  } catch (error) {
    console.error('Error validating Tequity Originals HMAC:', error)
    return false
  }
}

/**
 * Extracts HMAC signature from X-Server-Authorization header
 * Header format: HMAC-SHA256 <signature> or just <signature>
 * @param {string} header - X-Server-Authorization header value
 * @returns {string|null} - Extracted HMAC signature or null
 */
export const extractHmacFromHeader = (header) => {
  if (!header) {
    return null
  }

  // Remove 'HMAC-SHA256 ' prefix if present
  const hmac = header.replace(/^HMAC-SHA256\s+/i, '').trim()

  return hmac || null
}

/**
 * Validates HMAC with automatic header extraction
 * @param {Object} req - Express request object
 * @param {string} secretKey - Secret key for validation
 * @returns {boolean} - True if HMAC is valid, false otherwise
 */
export const validateTequityRequest = (req, secretKey = null) => {
  try {
    // Extract HMAC from X-Server-Authorization header
    const authHeader = req.headers['x-server-authorization']
    const receivedHmac = extractHmacFromHeader(authHeader)

    if (!receivedHmac) {
      console.warn('Missing or invalid X-Server-Authorization header')
      return false
    }

    // Get raw request body
    const payload = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body)

    // Validate HMAC
    return validateTequityHMAC(receivedHmac, payload, secretKey)
  } catch (error) {
    console.error('Error validating Tequity request:', error)
    return false
  }
}

/**
 * Generates HMAC for outgoing Tequity Originals API requests
 * @param {Object} requestData - Request data to sign
 * @param {string} secretKey - Secret key for HMAC generation
 * @returns {string} - HMAC signature for X-Server-Authorization header
 */
export const signTequityRequest = (requestData, secretKey = null) => {
  try {
    const hmac = generateTequityHMAC(requestData, secretKey)
    return hmac
  } catch (error) {
    console.error('Error signing Tequity request:', error)
    throw error
  }
}

/**
 * Helper function to verify HMAC with detailed logging for debugging
 * @param {string} receivedHmac - HMAC from header
 * @param {string|Object} payload - Request payload
 * @param {string} secretKey - Secret key
 * @returns {Object} - Validation result with details
 */
export const verifyTequityHMACDebug = (receivedHmac, payload, secretKey = null) => {
  try {
    const secret = secretKey || config.get('tequityOriginals.secretKey')
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload)
    const expectedHmac = generateTequityHMAC(payloadString, secret)

    const isValid = receivedHmac.toLowerCase() === expectedHmac.toLowerCase()

    return {
      isValid,
      receivedHmac: receivedHmac.toLowerCase(),
      expectedHmac: expectedHmac.toLowerCase(),
      payloadLength: payloadString.length,
      payloadPreview: payloadString.substring(0, 100)
    }
  } catch (error) {
    return {
      isValid: false,
      error: error.message
    }
  }
}
