import crypto from 'crypto'
import config from '../configs/app.config'
import stringify from 'json-stable-stringify'

/**
 * Verify Breeze Cash webhook signature
 *
 * According to Breeze documentation:
 * Webhooks should be verified using the signature field to ensure authenticity
 *
 * @param {Object} payload - The webhook payload (type, data, signature)
 * @param {string} receivedSignature - The signature from the webhook
 * @returns {boolean} - True if signature is valid
 */
export const verifyBreezeWebhookSignature = (payload, receivedSignature) => {
  try {
    const webhookSecret = config.get('breezecash.breezecash_webhook_secret')

    if (!webhookSecret) {
      console.error('❌ BREEZE WEBHOOK: API secret key not configured')
      return false
    }

    if (!payload || !receivedSignature) {
      console.error('❌ BREEZE WEBHOOK: Missing payload or signature')
      return false
    }

    // Create a copy of payload without the signature field
    const payloadToVerify = {
      type: payload.type,
      data: payload.data
    }

    console.log('🔐 BREEZE WEBHOOK: Payload =======', payload)
    console.log('🔐 BREEZE WEBHOOK: payloadToVerify =====', payloadToVerify)

    // Convert payload to canonical JSON string
    const payloadString = stringify(payloadToVerify)

    // Create HMAC SHA256 signature
    const hmac = crypto.createHmac('sha256', webhookSecret)
    hmac.update(payloadString)
    const calculatedSignature = hmac.digest('base64')

    // Compare signatures
    const isValid = calculatedSignature === receivedSignature

    if (!isValid) {
      console.warn('⚠️ BREEZE WEBHOOK: Signature verification failed')
      console.warn(`Expected: ${calculatedSignature}`)
      console.warn(`Received: ${receivedSignature}`)
    }

    return isValid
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
