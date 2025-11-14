import crypto from 'crypto'
import config from '../configs/app.config'
import stringify from 'json-stable-stringify'

/**
 * Verify Breeze Cash webhook signature
 *
 * According to Breeze documentation:
 * Signature is generated from the 'data' field only using HMAC SHA256
 * Must use timingSafeEqual for secure comparison
 *
 * @param {Object} data - The webhook data field (NOT the entire payload)
 * @param {string} receivedSignature - The signature from the webhook
 * @returns {boolean} - True if signature is valid
 */
export const verifyBreezeWebhookSignature = (data, receivedSignature) => {
  try {
    const webhookSecret = config.get('breezecash.breezecash_webhook_secret')

    if (!webhookSecret) {
      console.error('❌ BREEZE WEBHOOK: API secret key not configured')
      return false
    }

    if (!data || !receivedSignature) {
      console.error('❌ BREEZE WEBHOOK: Missing data or signature')
      return false
    }

    console.log('🔐 BREEZE WEBHOOK: Data to verify =====', JSON.stringify(data))

    // Convert data to canonical JSON string (only the data field, not type)
    const dataString = stringify(data)

    // Create HMAC SHA256 signature
    const expectedSignature = crypto.createHmac('sha256', webhookSecret)
      .update(dataString)
      .digest('base64')

    // Securely compare signatures using timingSafeEqual
    const signatureIsValid = crypto.timingSafeEqual(
      Buffer.from(receivedSignature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8')
    )

    if (!signatureIsValid) {
      console.warn('⚠️ BREEZE WEBHOOK: Signature verification failed')
      console.warn(`Expected: ${expectedSignature}`)
      console.warn(`Received: ${receivedSignature}`)
      console.warn(`Data string: ${dataString}`)
    } else {
      console.log('✅ BREEZE WEBHOOK: Signature verified successfully')
    }

    return signatureIsValid
  } catch (error) {
    console.error('❌ BREEZE WEBHOOK: Error verifying signature', error)
    return false
  }
}

/**
 * Log webhook event details for debugging
 *
 * @param {Object} payload - The webhook payload
 */
export const logWebhookEvent = (payload) => {
  const { type, data } = payload

  console.log('\n========== BREEZE WEBHOOK RECEIVED ==========')
  console.log(`Type: ${type}`)
  console.log(`Payout Page ID: ${data.id}`)
  console.log(`Status: ${data.status}`)

  if (data.pendingStatus) {
    console.log(`Pending Sub-Status: ${data.pendingStatus}`)
  }

  console.log(`Amount: ${data.amount} ${data.fundingCurrency}`)
  console.log(`Client Reference: ${data.clientReferenceId}`)
  console.log(`Customer Email: ${data.customer?.email}`)
  console.log('============================================\n')
}
