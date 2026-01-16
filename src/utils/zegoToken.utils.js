import { createCipheriv } from 'crypto'

/**
 * Error codes for ZEGO token generation
 */
const ErrorCode = {
  SUCCESS: 0,
  APP_ID_INVALID: 1,
  USER_ID_INVALID: 3,
  SECRET_INVALID: 5,
  EFFECTIVE_TIME_IN_SECONDS_INVALID: 6
}

/**
 * Generate random number within given range
 * @param {number} a - Lower bound
 * @param {number} b - Upper bound
 * @returns {number} Random number between a and b
 */
const generateRandomNumber = (a, b) => {
  return Math.ceil((a + (b - a)) * Math.random())
}

/**
 * Generate random 16 character string for initialization vector
 * Used in AES encryption for ZEGO token generation
 * @returns {string} Random 16-character alphanumeric string
 */
const makeRandomIv = () => {
  const str = '0123456789abcdefghijklmnopqrstuvwxyz'
  const result = []
  for (let i = 0; i < 16; i++) {
    const r = Math.floor(Math.random() * str.length)
    result.push(str.charAt(r))
  }
  return result.join('')
}

/**
 * Determine AES algorithm based on key length
 * Supports AES-128, AES-192, and AES-256 based on key size
 * @param {string} keyBase64 - Base64 encoded encryption key
 * @returns {string} AES algorithm identifier (aes-128-cbc, aes-192-cbc, or aes-256-cbc)
 * @throws {Error} If key length is not 16, 24, or 32 bytes
 */
const getAlgorithm = (keyBase64) => {
  const key = Buffer.from(keyBase64)
  switch (key.length) {
    case 16:
      return 'aes-128-cbc'
    case 24:
      return 'aes-192-cbc'
    case 32:
      return 'aes-256-cbc'
    default:
      throw new Error(`Invalid key length: ${key.length}`)
  }
}

/**
 * AES encryption using CBC mode with PKCS5 padding
 * Encrypts plain text using AES cipher with provided key and IV
 * @param {string} plainText - Text to encrypt
 * @param {string} key - Encryption key (16, 24, or 32 bytes)
 * @param {string} iv - Initialization vector (16 characters)
 * @returns {ArrayBuffer} Encrypted data as ArrayBuffer
 */
const aesEncrypt = (plainText, key, iv) => {
  const cipher = createCipheriv(getAlgorithm(key), key, iv)
  cipher.setAutoPadding(true)
  const encrypted = cipher.update(plainText)
  const final = cipher.final()
  const out = Buffer.concat([encrypted, final])
  return Uint8Array.from(out).buffer
}

/**
 * Generate ZEGO Token04 for user authentication
 *
 * Creates an encrypted token containing user information and expiration time.
 * Token structure: '04' + Base64(expire_time + iv_length + iv + encrypted_length + encrypted_data)
 *
 * @param {number} appId - ZEGO application ID
 * @param {string} userId - Unique user identifier
 * @param {string} secret - 32-byte secret key for encryption
 * @param {number} effectiveTimeInSeconds - Token validity duration in seconds
 * @param {string} payload - Optional additional payload data
 * @returns {string} Base64 encoded ZEGO token with '04' prefix
 * @throws {Error} If any parameter validation fails
 */
export const generateToken04 = (appId, userId, secret, effectiveTimeInSeconds, payload) => {
  // Validate appId
  if (!appId || typeof appId !== 'number') {
    throw new Error(`appID invalid: ${ErrorCode.APP_ID_INVALID}`)
  }

  // Validate userId
  if (!userId || typeof userId !== 'string') {
    throw new Error(`userId invalid: ${ErrorCode.USER_ID_INVALID}`)
  }

  // Validate secret key (must be exactly 32 bytes)
  if (!secret || typeof secret !== 'string' || secret.length !== 32) {
    throw new Error(`secret must be a 32 byte string: ${ErrorCode.SECRET_INVALID}`)
  }

  // Validate effectiveTimeInSeconds
  if (!effectiveTimeInSeconds || typeof effectiveTimeInSeconds !== 'number') {
    throw new Error(`effectiveTimeInSeconds invalid: ${ErrorCode.EFFECTIVE_TIME_IN_SECONDS_INVALID}`)
  }

  // Get current timestamp in seconds
  const createTime = Math.floor(new Date().getTime() / 1000)

  // Build token information object
  const tokenInfo = {
    app_id: appId,
    user_id: userId,
    nonce: generateRandomNumber(-2147483648, 2147483647),
    ctime: createTime,
    expire: createTime + effectiveTimeInSeconds,
    payload: payload || ''
  }

  // Convert token info to JSON string for encryption
  const plaintText = JSON.stringify(tokenInfo)

  // Generate random initialization vector
  const iv = makeRandomIv()

  // Encrypt token information
  const encryptBuf = aesEncrypt(plaintText, secret, iv)

  // Create binary buffers for token structure
  const expireBuffer = new Uint8Array(8) // 8 bytes for expire timestamp
  const ivLengthBuffer = new Uint8Array(2) // 2 bytes for IV length
  const encryptLengthBuffer = new Uint8Array(2) // 2 bytes for encrypted data length

  // Write expire timestamp as BigInt (8 bytes)
  new DataView(expireBuffer.buffer).setBigInt64(0, BigInt(tokenInfo.expire), false)

  // Write IV length (2 bytes)
  new DataView(ivLengthBuffer.buffer).setUint16(0, iv.length, false)

  // Write encrypted data length (2 bytes)
  new DataView(encryptLengthBuffer.buffer).setUint16(0, encryptBuf.byteLength, false)

  // Concatenate all parts: expire + iv_length + iv + encrypt_length + encrypted_data
  const buf = Buffer.concat([
    Buffer.from(expireBuffer),
    Buffer.from(ivLengthBuffer),
    Buffer.from(iv),
    Buffer.from(encryptLengthBuffer),
    Buffer.from(encryptBuf)
  ])

  // Convert to DataView for final encoding
  const dv = new DataView(Uint8Array.from(buf).buffer)

  // Return token with '04' version prefix + Base64 encoded binary data
  return '04' + Buffer.from(dv.buffer).toString('base64')
}
