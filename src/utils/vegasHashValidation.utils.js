import crypto from 'crypto'
import config from '../configs/app.config'

/**
 * Vegas Software Hash Validation Utilities
 *
 * This module handles the generation and validation of hash keys
 * for Vegas Software wallet API callbacks as per their documentation.
 *
 * Hash generation follows these steps:
 * 1. Sort all parameters by keys in alphabetical order
 * 2. Append them in key1=value1&key2=value2 format
 * 3. Append the secret key at the end
 * 4. Calculate MD5 hash and return as hexadecimal
 */

/**
 * Generates MD5 hash for Vegas Software API requests
 * @param {Object} params - Request parameters (excluding hash_key)
 * @param {string} secretKey - Secret key for hash generation
 * @returns {string} - MD5 hash in hexadecimal format
 */
export const generateVegasHash = (params, secretKey = null) => {
  try {
    // Use provided secret key or fall back to config
    const secret = secretKey || config.get('vegasSoftware.secretKey')
    
    if (!secret) {
      throw new Error('Vegas Software secret key not configured')
    }

    // Remove hash_key if present in params
    const { hash_key, ...paramsWithoutHash } = params

    // Sort parameters by keys in alphabetical order
    const sortedKeys = Object.keys(paramsWithoutHash).sort()

    // Build query string in key1=value1&key2=value2 format
    const queryString = sortedKeys
      .map(key => `${key}=${paramsWithoutHash[key]}`)
      .join('&')

    // Append secret key at the end
    const stringToHash = queryString + secret

    // Generate MD5 hash
    const hash = crypto.createHash('md5').update(stringToHash).digest('hex')

    return hash
  } catch (error) {
    console.error('Error generating Vegas Software hash:', error)
    throw error
  }
}

/**
 * Validates hash for incoming Vegas Software callback requests
 * @param {Object} params - Request parameters including hash_key
 * @param {string} secretKey - Secret key for validation
 * @returns {boolean} - True if hash is valid, false otherwise
 */
export const validateVegasHash = (params, secretKey = null) => {
  try {
    const { hash_key, ...paramsWithoutHash } = params

    if (!hash_key) {
      console.warn('No hash_key provided in request')
      return false
    }

    // Generate expected hash
    const expectedHash = generateVegasHash(paramsWithoutHash, secretKey)

    // Compare hashes
    const isValid = hash_key === expectedHash

    if (!isValid) {
      console.warn('Hash validation failed')
      console.warn('Expected hash:', expectedHash)
      console.warn('Received hash:', hash_key)
    }

    return isValid
  } catch (error) {
    console.error('Error validating Vegas Software hash:', error)
    return false
  }
}

/**
 * Generates hash for specific API endpoints with custom parameter combinations
 * @param {Object} params - Request parameters
 * @param {string} hashType - Type of hash to generate
 * @param {string} secretKey - Secret key for hash generation
 * @returns {string} - MD5 hash in hexadecimal format
 */
export const generateVegasHashByType = (params,  hashType, secretKey = null) => {
  try {
 
    const secret = secretKey || config.get('vegasSoftware.secretKey')

    if (!secret) {
      throw new Error('Vegas Software secret key not configured')
    }

    let stringToHash = ''

    switch (hashType) {
      case 'login':
        // For login: session_id + secret key
        stringToHash = params.session_id + secret
        break

      case 'balance':
        // For balance: session_id + secret key
        stringToHash = params.session_id + secret
        break

      case 'debit':
        // For debit: session_id + value + game_round_id + game_transaction_id + secret key
        stringToHash = params.session_id + params.value.toString() + params.game_round_id + params.game_transaction_id + secret
        break

      case 'credit':
        // For credit: session_id + value + game_round_id + game_transaction_id + secret key
        stringToHash = params.session_id + params.value.toString() + params.game_round_id + params.game_transaction_id + secret
        break

      case 'refund':
        // For refund: session_id + value + game_round_id + game_transaction_id + secret key
        stringToHash = params.session_id + params.value.toString() + params.game_round_id + params.game_transaction_id + secret
        break

      case 'freespins_credit':
        // For free spins credit: account_id + game_transaction_id + secret key
        stringToHash = params.account_id + params.game_transaction_id + secret
        break

      default:
        // Default to standard hash generation
        return generateVegasHash(params, secretKey)
    }
    console.log('stringToHash', stringToHash)
    // Generate MD5 hash
    const hash = crypto.createHash('md5').update(stringToHash).digest('hex')
    return hash
  } catch (error) {
    console.error('Error generating Vegas Software hash by type:', error)
    throw error
  }
}

/**
 * Validates hash for specific API endpoints
 * @param {Object} params - Request parameters including hash_key
 * @param {string} hashType - Type of hash to validate
 * @param {string} secretKey - Secret key for validation
 * @returns {boolean} - True if hash is valid, false otherwise
 */
export const validateVegasHashByType = (params, hashType, secretKey = null) => {
  try {
    const { hash_key, ...paramsWithoutHash } = params

    if (!hash_key) {
      console.warn('No hash_key provided in request')
      return false
    }

    // Generate expected hash for the specific type
    const expectedHash = generateVegasHashByType(paramsWithoutHash, hashType, secretKey)

    // Compare hashes
    const isValid = hash_key === expectedHash

    if (!isValid) {
      console.warn(`Hash validation failed for ${hashType}`)
      console.warn('Expected hash:', expectedHash)
      console.warn('Received hash:', hash_key)
    }

    return isValid
  } catch (error) {
    console.error('Error validating Vegas Software hash by type:', error)
    return false
  }
}

/**
 * Utility function to log hash generation details for debugging
 * @param {Object} params - Request parameters
 * @param {string} hashType - Type of hash being generated
 * @param {string} secretKey - Secret key used
 */
export const debugHashGeneration = (params, hashType, secretKey = null) => {
  try {
    const secret = secretKey || config.get('vegasSoftware.secretKey')
    const { hash_key, ...paramsWithoutHash } = params

    console.log('=== Vegas Software Hash Debug ===')
    console.log('Hash Type:', hashType)
    console.log('Parameters:', JSON.stringify(paramsWithoutHash, null, 2))
    console.log('Secret Key:', secret ? `${secret.substring(0, 8)}...` : 'NOT SET')
    
    const hash = generateVegasHashByType(paramsWithoutHash, hashType, secret)
    console.log('Generated Hash:', hash)
    console.log('===============================')
  } catch (error) {
    console.error('Error in hash debug:', error)
  }
}

export default {
  generateVegasHash,
  validateVegasHash,
  generateVegasHashByType,
  validateVegasHashByType,
  debugHashGeneration
}
