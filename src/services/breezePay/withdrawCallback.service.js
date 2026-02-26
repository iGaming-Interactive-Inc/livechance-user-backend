import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { TRANSACTION_STATUS } from '../../libs/constants'
import { verifyBreezeWebhookSignature, logWebhookEvent } from '../../helpers/breezeWebhook.helper'
import axios from 'axios'
import config from '../../configs/app.config'
import {
  handleCreated,
  handlePending,
  handleProcessing,
  handleProcessed,
  handleRefunded,
  handleCancelled,
  handleExpired,
  handleRejected
} from './helpers/statusHandlers'

// ---------------------------------------------------------------------------
// AJV schema — matches Breeze webhook payload
// ---------------------------------------------------------------------------
const schema = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: ['PAYOUT_PAGE_STATUS_UPDATE', 'PAYOUT_PAGE_PENDING_STATUS_UPDATE']
    },
    data: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: {
          type: 'string',
          enum: ['CREATED', 'PENDING', 'PROCESSING', 'PROCESSED', 'REFUNDED', 'CANCELLED', 'EXPIRED', 'REJECTED']
        },
        pendingStatus: {
          type: 'string',
          enum: ['PENDING_USER_CONFIRMATION', 'PENDING_USER_ONBOARDING', 'PENDING_INTERNAL_REVIEW', 'PENDING_MERCHANT_RELEASE']
        },
        amount: { type: 'number' },
        fundingCurrency: { type: 'string' },
        clientReferenceId: { type: 'string' },
        releaseMethod: { type: 'string' },
        merchant: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            livemode: { type: 'boolean' }
          }
        },
        customer: {
          type: 'object',
          properties: {
            email: { type: 'string' }
          }
        }
      },
      required: ['id', 'status', 'amount']
    },
    signature: { type: 'string' }
  },
  // signature is optional — may come from headers or may be absent
  required: ['type', 'data']
}

const constraints = ajv.compile(schema)

// ---------------------------------------------------------------------------
// Valid status transitions (from Breeze docs + PROCESSED→REFUNDED)
// If the incoming status is not in the set for the current DB status we
// return 200 (so Breeze stops retrying) but do nothing.
// ---------------------------------------------------------------------------
const VALID_TRANSITIONS = {
  [TRANSACTION_STATUS.CREATED]: new Set(['PENDING', 'PROCESSING', 'CANCELLED', 'EXPIRED']),
  [TRANSACTION_STATUS.PENDING]: new Set(['PENDING', 'PROCESSING', 'CANCELLED', 'EXPIRED', 'REJECTED']),
  [TRANSACTION_STATUS.PROCESSING]: new Set(['PROCESSED', 'REFUNDED']),
  // PROCESSED maps to COMPLETED in our DB
  [TRANSACTION_STATUS.COMPLETED]: new Set(['REFUNDED']),
  // Terminal states
  [TRANSACTION_STATUS.REFUNDED]: new Set(),
  [TRANSACTION_STATUS.CANCELLED]: new Set(),
  [TRANSACTION_STATUS.EXPIRED]: new Set()
}

// Map Breeze status strings to our DB TRANSACTION_STATUS values for lookup
const BREEZE_TO_DB_STATUS = {
  CREATED: TRANSACTION_STATUS.CREATED,
  PENDING: TRANSACTION_STATUS.PENDING,
  PROCESSING: TRANSACTION_STATUS.PROCESSING,
  PROCESSED: TRANSACTION_STATUS.COMPLETED,
  REFUNDED: TRANSACTION_STATUS.REFUNDED,
  CANCELLED: TRANSACTION_STATUS.CANCELLED,
  EXPIRED: TRANSACTION_STATUS.EXPIRED,
  REJECTED: TRANSACTION_STATUS.CANCELLED // REJECTED maps to CANCELLED in our DB
}

// ---------------------------------------------------------------------------
// Main service
// ---------------------------------------------------------------------------
export default class WithdrawalCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          Wallet: WalletModel,
          PaymentTransaction: PaymentTransactionModel,
          Currency: CurrencyModel,
          WalletSource: WalletSourceModel,
          User: UserModel,
          CrmTemplate: CrmTemplateModel
        },
        sequelizeTransaction
      } = this.context

      const { data: payoutData, signature } = this.args
      const {
        id: pageId,
        status: paymentStatus,
        pendingStatus,
        amount: withdrawAmountInCents,
        fundingCurrency
      } = payoutData

      const withdrawAmount = withdrawAmountInCents / 100

      // Sanitize currency
      const publishCurrency = /^[A-Z]{3}$/.test(String(fundingCurrency || '').toUpperCase())
        ? String(fundingCurrency).toUpperCase()
        : 'USD'

      // Log for debugging
      logWebhookEvent(this.args)

      // ---- 1. Verify signature ----
      const rawBody = this.context.rawBody
      if (!rawBody) {
        console.error('Raw body not available for signature verification')
        return this.addError('MissingRawBodyError', 'Raw request body required for signature verification')
      }

      const parsedBody = JSON.parse(rawBody.toString('utf8'))
      if (!verifyBreezeWebhookSignature(parsedBody.data, signature)) {
        console.error(`Invalid signature for pageId: ${pageId}`)
        return this.addError('InvalidSignatureError', 'Webhook signature verification failed')
      }

      // ---- 2. Find transaction ----
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })
      if (!transaction) return { status: 200, message: 'Transaction not found — acknowledging.' }

      // ---- 3. Idempotency guard — check status transition ----
      const allowedNext = VALID_TRANSITIONS[transaction.status]
      if (!allowedNext || !allowedNext.has(paymentStatus)) {
        console.log(`Ignoring ${paymentStatus} — current DB status "${transaction.status}" does not allow this transition.`)
        return { status: 200, message: 'Duplicate or out-of-order webhook — ignored.' }
      }

      // ---- 4. Lock wallet ----
      const walletInfo = await WalletModel.findOne({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { id: transaction.sourceWalletId },
        include: [{ attributes: ['code'], model: CurrencyModel, as: 'currency' }],
        transaction: sequelizeTransaction
      })
      if (!walletInfo) return { status: 200, message: 'Wallet not found — acknowledging.' }

      const userId = transaction.actioneeId

      // Fetch user for emails
      const user = await UserModel.findOne({
        where: { id: userId },
        attributes: ['id', 'email', 'userName', 'firstName', 'lastName'],
        transaction: sequelizeTransaction
      })

      // ---- 5. Build email helper ----
      const sendRedemptionEmail = async (category) => {
        try {
          if (!user?.email) return
          const crmTemplate = await CrmTemplateModel.findOne({
            where: { category },
            transaction: sequelizeTransaction
          })
          if (!crmTemplate) return

          await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
            email: user.email,
            crmId: crmTemplate.id,
            emailDynamicData: {
              email: user.email,
              name: user.userName || user.firstName || 'User',
              amount: withdrawAmount.toFixed(2),
              currencyCode: publishCurrency,
              appName: config.get('app.appName'),
              pageId
            }
          })
        } catch (err) {
          console.error(`Email send failed (${category}): ${err.message}`)
        }
      }

      // ---- 6. Dispatch to handler ----
      const ctx = {
        transaction,
        sequelizeTransaction,
        walletInfo,
        userId,
        withdrawAmount,
        pageId,
        publishCurrency,
        pendingStatus,
        WalletSourceModel,
        serviceContext: this.context,
        sendRedemptionEmail,
        breezeApiUrl: config.get('breezecash.breezecash_api_url'),
        breezeApiKey: config.get('breezecash.breezecash_api_key'),
        breezeLiveMode: config.get('breezecash.breezecash_live_mode')
      }

      const handlers = {
        CREATED: handleCreated,
        PENDING: handlePending,
        PROCESSING: handleProcessing,
        PROCESSED: handleProcessed,
        REFUNDED: handleRefunded,
        CANCELLED: handleCancelled,
        EXPIRED: handleExpired,
        REJECTED: handleRejected
      }

      const handler = handlers[paymentStatus]
      if (!handler) {
        console.warn(`Unknown payout status: ${paymentStatus}`)
        return { status: 200, message: `Unknown status: ${paymentStatus}` }
      }

      return await handler(ctx)
    } catch (error) {
      console.error('Webhook handler error:', error.message, error.stack)
      return this.addError('RedemptionCallbackError', `Failed to process webhook: ${error.message}`)
    }
  }
}
