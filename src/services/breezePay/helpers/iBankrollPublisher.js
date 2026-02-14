import axios from 'axios'
import config from '../../../configs/app.config'
import { v4 as uuidv4 } from 'uuid'

/**
 * Publish a withdrawal event to the admin-backend iBankroll endpoint.
 *
 * Replaces the 8 identical copy-pasted blocks that were scattered across the
 * old webhook handler. Fire-and-forget — errors are logged but never thrown.
 *
 * @param {Object} opts
 * @param {Object} opts.transaction   - PaymentTransaction model instance
 * @param {number|string} opts.userId - User ID
 * @param {string} opts.status        - Breeze status string (e.g. 'PROCESSING')
 * @param {number} opts.amount        - Dollar amount (NOT cents)
 * @param {string} opts.currency      - ISO currency code (e.g. 'USD')
 * @param {string} opts.pageId        - Breeze payout page ID
 * @param {Object} [opts.metadata]    - Extra metadata fields to merge
 */
export async function publishWithdrawalEvent ({ transaction, userId, status, amount, currency, pageId, metadata = {} }) {
  try {
    const adminBackendUrl = config.get('admin_backend_app_url')
    if (!adminBackendUrl) return

    const basicAuthUsername = config.get('basic_auth.username')
    const basicAuthPassword = config.get('basic_auth.password')
    const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')

    await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
      transaction_id: transaction.transactionId,
      message_id: uuidv4(),
      user_id: String(userId),
      type: 'withdrawal',
      status,
      amount,
      currency,
      transaction_unix_timestamp: Math.floor(Date.now() / 1000),
      metadata: {
        page_id: pageId,
        ...metadata
      }
    }, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuthToken}`
      },
      timeout: 5000
    })
  } catch (err) {
    console.error(`iBankroll publish (withdrawal ${status}) failed:`, err.message)
  }
}
