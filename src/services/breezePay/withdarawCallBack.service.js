import { plus } from 'number-precision'
import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { deductFromWalletSources } from '../../helpers/walletSync.helper'
import CalculateRedeemableBalanceService from '../redemption/calculateRedeemableBalance.service'
import { verifyBreezeWebhookSignature, logWebhookEvent } from '../../helpers/breezeWebhook.helper'
import axios from 'axios'
import config from '../../configs/app.config'
import { v4 as uuidv4 } from 'uuid'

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
          enum: ['CREATED', 'PENDING', 'PROCESSING', 'PROCESSED', 'REFUNDED', 'CANCELLED', 'EXPIRED']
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
  required: ['type', 'data', 'signature']
}

const constraints = ajv.compile(schema)

export default class WithdrawalCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    // const responseObject = {}
    try {
      const {
        dbModels: {
          Wallet: WalletModel,
          PaymentTransaction: PaymentTransactionModel,
          Currency: CurrencyModel,
          WalletSource: WalletSourceModel
        },
        sequelizeTransaction
      } = this.context

      // Extract data from webhook payload
      const {
        type: webhookType,
        data: payoutData,
        signature
      } = this.args

      const {
        id: pageId,
        status: paymentStatus,
        pendingStatus,
        amount: withdrawAmountInCents,
        fundingCurrency
      } = payoutData

      const withdrawAmount = withdrawAmountInCents / 100 // Convert cents to standard currency unit

      // Sanitize currency to ISO 4217 3-letter uppercase; map tokens like USDC → USD
      const publishCurrency = /^[A-Z]{3}$/.test(String(fundingCurrency || '').toUpperCase())
        ? String(fundingCurrency).toUpperCase()
        : 'USD'

      console.log(`\n==========withdrawAmount ${withdrawAmount} BREEZE WITHDRAWAL WEBHOOK RECEIVED ==========`)

      // Log webhook event for debugging
      logWebhookEvent(this.args)

      // Get raw body from context for signature verification
      const rawBody = this.context.rawBody

      if (!rawBody) {
        console.error('❌ BREEZE WEBHOOK: Raw body not available for signature verification')
        return this.addError('MissingRawBodyError', 'Raw request body required for signature verification')
      }

      // Parse raw body to get the data field
      const parsedBody = JSON.parse(rawBody.toString('utf8'))
      const dataFromRawBody = parsedBody.data

      // Verify webhook signature for security
      // According to Breeze docs: signature is generated from the 'data' field only
      const isValidSignature = verifyBreezeWebhookSignature(dataFromRawBody, signature)
      if (!isValidSignature) {
        console.error(`❌ BREEZE WEBHOOK: Invalid signature for pageId: ${pageId}`)
        return this.addError('InvalidSignatureError', 'Webhook signature verification failed')
      }

      console.log(`✅ BREEZE WEBHOOK: Signature verified successfully for pageId: ${pageId}`)

      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })

      if (!transaction) return { status: 404, message: 'Transaction not found.' }

      const walletInfo = await WalletModel.findOne({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { id: transaction.sourceWalletId },
        include: [
          {
            attributes: ['code'],
            model: CurrencyModel,
            as: 'currency'
          }
        ],
        transaction: sequelizeTransaction
      })

      if (!walletInfo) return { status: 404, message: 'Wallet not found.' }

      // Get userId from the transaction record
      const userId = transaction.actioneeId

      const { result, successful, errors } = await CalculateRedeemableBalanceService.execute({ userId }, this.context)

      if (!result.isEligible || !successful) {
        return this.addError('NotEligibleForRedemption', 'Redemption eligibility criteria not met.')
      }

      console.log(`🔍 REDEMPTION DATA: Total redeemable: ${result.redeemableBalance}, WSC: ${result.scCoin.wsc}, BSC: ${result.scCoin.bsc}`)

      // Handle different payout statuses according to Breeze documentation
      switch (paymentStatus) {
        case 'CREATED':
          // Payout page created - initial state, no action needed on wallet yet
          transaction.status = TRANSACTION_STATUS.CREATED
          transaction.comments = 'Payout page has been created successfully'
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'CREATED',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal CREATED) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON()
          }, walletInfo.ownerId)
          return { status: 200, message: 'Payout page created.' }

        case 'PENDING':
          // Handle sub-statuses for PENDING state
          transaction.status = TRANSACTION_STATUS.PENDING

          if (pendingStatus) {
            switch (pendingStatus) {
              case 'PENDING_USER_CONFIRMATION':
                transaction.comments = 'Waiting for customer to provide payout method and details'
                break
              case 'PENDING_USER_ONBOARDING':
                transaction.comments = 'Waiting for customer to complete KYC verification'
                break
              case 'PENDING_INTERNAL_REVIEW':
                transaction.comments = 'Waiting for internal checks to be completed'
                break
              case 'PENDING_MERCHANT_RELEASE':
                transaction.comments = 'Waiting for merchant to release the payout'
                break
              default:
                transaction.comments = 'The withdrawal is pending'
            }
          } else {
            transaction.comments = 'The withdrawal is pending'
          }

          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'PENDING',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId, pending_status: pendingStatus }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal PENDING) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON()
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction is pending.', pendingStatus }

        case 'PROCESSING':
          // Breeze is interacting with third-party providers to send funds
          transaction.status = TRANSACTION_STATUS.PROCESSING
          transaction.comments = 'Breeze is processing the payout through third-party providers'
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'PROCESSING',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal PROCESSING) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction is processing.' }

        case 'PROCESSED':
          // Funds successfully sent - this is the completion state
          if (transaction.status === TRANSACTION_STATUS.COMPLETED) {
            return { status: 200, message: 'Transaction already completed.' }
          }

          console.log(`🔍 WITHDRAWAL DEBUG: Processing PROCESSED status for pageId: ${pageId}`)
          console.log(`🔍 WITHDRAWAL DEBUG: Withdrawal amount: ${withdrawAmount} SC`)
          console.log(`🔍 WITHDRAWAL DEBUG: Wallet before - amount: ${walletInfo.amount}, scCoin:`, JSON.stringify(walletInfo.scCoin, null, 2))

          // Get wallet sources that are eligible for redemption (active or completed)
          const walletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          console.log(`🔍 WITHDRAWAL DEBUG: Found ${walletSources.length} eligible wallet sources`)

          if (walletSources.length > 0) {
            // Use redemption data from CalculateRedeemableBalanceService
            // This avoids recalculation and maintains consistency
            await deductFromWalletSources({
              amount: withdrawAmount,
              walletSources,
              wallet: walletInfo,
              WalletSourceModel,
              transaction: sequelizeTransaction,
              redemptionData: result // Pass the calculated redemption data
            })

            // Reload wallet to get updated scCoin values
            await walletInfo.reload({ transaction: sequelizeTransaction })
          } else {
            walletInfo.amount = Math.max(0, walletInfo.amount - withdrawAmount)
            await walletInfo.save({ transaction: sequelizeTransaction })
          }

          transaction.status = TRANSACTION_STATUS.COMPLETED
          transaction.isSuccess = true
          transaction.comments = 'Funds successfully sent to customer (crypto confirmed or bank accepted)'
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'PROCESSED',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal PROCESSED) failed:', e.message) }

          // Emit wallet update with new scCoin values
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction completed successfully.' }

        case 'REFUNDED':
          // Funds rejected by third-party provider and credited back
          transaction.status = TRANSACTION_STATUS.REFUNDED
          transaction.comments = 'Funds rejected by provider (invalid bank account/details) and refunded'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'REFUNDED',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal REFUNDED) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction has been refunded.' }

        case 'CANCELLED':
          // Payout page cancelled by merchant before processing
          transaction.status = TRANSACTION_STATUS.CANCELLED
          transaction.comments = 'The payout was cancelled by merchant'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'CANCELLED',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal CANCELLED) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction cancelled.' }

        case 'EXPIRED':
          // Payout page expired - customer never acted on it
          transaction.status = TRANSACTION_STATUS.EXPIRED
          transaction.comments = 'The payout page expired before customer completed action'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          // Non-blocking publish
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: transaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'withdrawal',
              status: 'EXPIRED',
              amount: withdrawAmount,
              currency: publishCurrency,
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal EXPIRED) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction expired.' }

        default:
          console.warn(`⚠️ Unknown payout status: ${paymentStatus}`)
          return { status: 202, message: `Unknown transaction status: ${paymentStatus}` }
      }
    } catch (error) {
      return this.addError('RedemptionCallbackError', 'Failed to do redemption' || error.message)
    }
  }
}
