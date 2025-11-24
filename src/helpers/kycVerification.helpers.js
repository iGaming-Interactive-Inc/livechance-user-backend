import axios from 'axios'
import crypto from 'crypto'
import config from '../configs/app.config'

/**
 * Verify webhook signature from Sumsub
 * @param {Buffer} rawBody - Raw request body as buffer
 * @param {string} receivedDigest - x-payload-digest header value
 * @param {string} digestAlgorithm - x-payload-digest-alg header value (HMAC_SHA1_HEX, HMAC_SHA256_HEX, HMAC_SHA512_HEX)
 * @param {string} webhookSecret - Secret key configured in Sumsub webhook
 * @returns {boolean} - True if signature is valid
 */
export const verifyWebhookSignature = (rawBody, receivedDigest, digestAlgorithm = 'HMAC_SHA256_HEX', webhookSecret) => {
  if (!webhookSecret) {
    console.error('Webhook secret is not configured')
    return false
  }

  if (!receivedDigest) {
    console.error('No digest received in webhook headers')
    return false
  }

  // Map algorithm name to crypto algorithm
  const algoMap = {
    'HMAC_SHA1_HEX': 'sha1',
    'HMAC_SHA256_HEX': 'sha256',
    'HMAC_SHA512_HEX': 'sha512'
  }

  const algorithm = algoMap[digestAlgorithm]
  if (!algorithm) {
    console.error(`Unsupported digest algorithm: ${digestAlgorithm}`)
    return false
  }

  try {
    // Calculate digest using raw body
    const calculatedDigest = crypto
      .createHmac(algorithm, webhookSecret)
      .update(rawBody)
      .digest('hex')

    // Compare digests (constant-time comparison to prevent timing attacks)
    const isValid = crypto.timingSafeEqual(
      Buffer.from(calculatedDigest),
      Buffer.from(receivedDigest)
    )

    if (!isValid) {
      console.error('Webhook signature verification failed: Digests do not match')
    }

    return isValid
  } catch (error) {
    console.error('Error verifying webhook signature:', error)
    return false
  }
}

// Sign the request based on Sumsub's guidelines
export const createSignature = ({ method, path, body, secretKey }) => {
  const timeStamp = Math.floor(Date.now() / 1000).toString()
  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(timeStamp + method.toUpperCase() + path + body)
    .digest('hex')

  return { timeStamp, signature }
}

export const createAccessToken = async ({
  externalUserId,
  levelName,
  ttlInSecs = 600,
  secretKey,
  appToken
}) => {
  const method = 'POST'
  const path = '/resources/accessTokens/sdk'
  const bodyObj = {
    ttlInSecs,
    userId: externalUserId,
    levelName
    // you can optionally add applicantIdentifiers here
  }
  const body = JSON.stringify(bodyObj)
  const { timeStamp, signature } = createSignature({
    method,
    path,
    body,
    secretKey
  })

  try {
    const response = await axios({
      method,
      // url: `https://api.sumsub.com${path}`,
      url: `${config.get('kyc_verification.base_api_url')}${path}`,
      headers: {
        'Content-Type': 'application/json',
        'X-App-Token': appToken,
        'X-App-Access-Sig': signature,
        'X-App-Access-Ts': timeStamp
      },
      data: body
    })

    return response.data // { token, userId }
  } catch (error) {
    console.error('Error generating access token:', error.response?.data || error)
    throw error
  }
}
