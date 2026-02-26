import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import config from '../../configs/app.config'
import { v4 as uuidv4 } from 'uuid'
import { plus } from 'number-precision'
import { TRANSACTION_STATUS } from '../../libs/constants'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { verifyBreezeWebhookSignature, logWebhookEvent } from '../../helpers/breezeWebhook.helper'
import HandleSweepPackagePurchaseCallbackService from '../sweepPackage/handlePurchaseCallback.service'

// ---------------------------------------------------------------------------
// AJV schema — matches actual Breeze deposit webhook payload
// ---------------------------------------------------------------------------
const schema = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: ['PAYMENT_SUCCEEDED', 'PAYMENT_EXPIRED', 'PAYMENT_CREATED']
    },
    data: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
        status: { type: 'string' },
        amount: { type: 'number' }
      },
      required: ['pageId', 'status', 'amount']
    },
    signature: { type: 'string' }
  },
  // signature is optional — may come from headers (added by controller) or
  // may be absent in some Breeze async webhook deliveries
  required: ['type', 'data']
}

const constraints = ajv.compile(schema)

// ---------------------------------------------------------------------------
// Valid deposit status transitions
// If the incoming status is not in the set for the current DB status we
// return 200 (so Breeze stops retrying) but do nothing.
// ---------------------------------------------------------------------------
const VALID_TRANSITIONS = {
  // Transactions start as UNPAID (set by paymentPage.service.js)
  // Breeze deposit webhooks only send: UNPAID, PAID, EXPIRED
  [TRANSACTION_STATUS.UNPAID]: new Set(['PAID', 'EXPIRED']),
  // Terminal states — nothing allowed
  [TRANSACTION_STATUS.PAID]: new Set(),
  [TRANSACTION_STATUS.EXPIRED]: new Set()
}

// ---------------------------------------------------------------------------
// iBankroll publish helper (eliminates copy-paste)
// ---------------------------------------------------------------------------
async function publishToIBankroll ({ transactionId, userId, iBankrollStatus, amount, pageId }) {
  try {
    const adminBackendUrl = config.get('admin_backend_app_url')
    const basicAuthUsername = config.get('basic_auth.username')
    const basicAuthPassword = config.get('basic_auth.password')
    const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')

    await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
      transaction_id: transactionId,
      message_id: uuidv4(),
      user_id: String(userId),
      type: 'deposit',
      status: iBankrollStatus,
      amount,
      currency: 'USD',
      transaction_unix_timestamp: Math.floor(Date.now() / 1000),
      metadata: { page_id: pageId }
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
      timeout: 5000
    })
  } catch (e) {
    console.error(`iBankroll publish (deposit ${iBankrollStatus}) failed:`, e.message)
  }
}

// ---------------------------------------------------------------------------
// Main service
// ---------------------------------------------------------------------------
export default class DepositCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          Wallet: WalletModel,
          PaymentTransaction: PaymentTransactionModel
        },
        sequelizeTransaction
      } = this.context

      const { data: depositData, signature } = this.args
      const {
        pageId,
        status: paymentStatus,
        amount: callbackAmount
      } = depositData

      // Log for debugging
      logWebhookEvent(this.args)

      // ---- 1. Find transaction (before signature check for idempotency) ----
      const existingTransaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })

      if (!existingTransaction) {
        return { status: 200, message: 'Transaction not found — acknowledging.' }
      }

      // ---- 2. Early idempotency guard ----
      // If the transaction is already in a terminal state, return 200
      // immediately so Breeze stops retrying. No signature check needed
      // because there is nothing left to process.
      const terminalStatuses = new Set([TRANSACTION_STATUS.PAID, TRANSACTION_STATUS.EXPIRED])
      if (terminalStatuses.has(existingTransaction.status)) {
        console.log(`Deposit webhook for pageId ${pageId} — transaction already "${existingTransaction.status}", acknowledging.`)
        return { status: 200, message: 'Transaction already processed — acknowledging.' }
      }

      // ---- 3. Verify signature ----
      const rawBody = this.context.rawBody
      if (!rawBody) {
        console.error('Raw body not available for signature verification')
        return this.addError('MissingRawBodyError', 'Raw request body required for signature verification')
      }

      if (signature) {
        const parsedBody = JSON.parse(rawBody.toString('utf8'))
        if (!verifyBreezeWebhookSignature(parsedBody.data, signature)) {
          console.error(`Invalid signature for deposit pageId: ${pageId}`)
          return this.addError('InvalidSignatureError', 'Webhook signature verification failed')
        }
      } else {
        console.warn(`⚠️ No signature provided for deposit webhook pageId: ${pageId} — skipping verification`)
      }

      // ---- 4. Check if sweep package purchase — delegate ----
      if (existingTransaction.moreDetails?.isPurchase) {
        const purchaseArgs = {
          pageId,
          status: paymentStatus,
          amount: callbackAmount,
          bonusId: existingTransaction.moreDetails?.bonusId || null
        }
        const { result, successful, errors } = await HandleSweepPackagePurchaseCallbackService.execute(
          purchaseArgs,
          this.context
        )

        if (!successful) {
          return this.addError('PurchaseCallbackErrorType', errors?.join(', ') || 'Purchase callback failed')
        }

        return result
      }

      // ---- 5. Idempotency guard — check status transition ----
      const allowedNext = VALID_TRANSITIONS[existingTransaction.status]
      if (!allowedNext || !allowedNext.has(paymentStatus)) {
        console.log(`Ignoring deposit ${paymentStatus} — current DB status "${existingTransaction.status}" does not allow this transition.`)
        return { status: 200, message: 'Duplicate or out-of-order webhook — ignored.' }
      }

      // ---- 6. Lock wallet ----
      const userId = existingTransaction.actioneeId

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      // ---- 7. Handle status ----
      const iBankrollCtx = {
        transactionId: existingTransaction.transactionId,
        userId,
        amount: existingTransaction.amount,
        pageId
      }

      switch (paymentStatus) {
        case 'UNPAID': {
          existingTransaction.status = TRANSACTION_STATUS.UNPAID
          await existingTransaction.save({ transaction: sequelizeTransaction })
          await publishToIBankroll({ ...iBankrollCtx, iBankrollStatus: 'UNPAID' })
          return { status: 200, message: 'Deposit unpaid.' }
        }

        case 'PAID': {
          existingTransaction.isSuccess = true
          existingTransaction.status = TRANSACTION_STATUS.PAID
          // Use the ORIGINAL transaction amount, not the callback amount
          const creditAmount = existingTransaction.amount

          if (primaryCurrencyWallet) {
            const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +creditAmount)
            await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
            WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
          }
          await existingTransaction.save({ transaction: sequelizeTransaction })
          await publishToIBankroll({ ...iBankrollCtx, iBankrollStatus: 'PROCESSED' })
          return { status: 200, message: 'Deposit completed.' }
        }

        case 'EXPIRED': {
          existingTransaction.status = TRANSACTION_STATUS.EXPIRED
          await existingTransaction.save({ transaction: sequelizeTransaction })
          await publishToIBankroll({ ...iBankrollCtx, iBankrollStatus: 'EXPIRED' })
          return { status: 200, message: 'Deposit expired.' }
        }

        default:
          return { status: 200, message: `Unknown deposit status: ${paymentStatus} — acknowledging.` }
      }
    } catch (error) {
      console.error('Error in DepositCallback:', error.message, error.stack)
      return this.addError('DepositCallbackError', `Failed to process deposit webhook: ${error.message}`)
    }
  }
}
