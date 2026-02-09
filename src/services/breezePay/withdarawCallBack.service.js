import { plus } from 'number-precision'
import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS, EMAIL_TEMPLATE_CATEGORY } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { deductFromWalletSources, restoreToWalletSources } from '../../helpers/walletSync.helper'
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
          WalletSource: WalletSourceModel,
          User: UserModel,
          CrmTemplate: CrmTemplateModel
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

      // Fetch user details
      const user = await UserModel.findOne({
        where: { id: userId },
        attributes: ['id', 'email', 'userName', 'firstName', 'lastName'],
        transaction: sequelizeTransaction
      })

      console.log(`🔍 WEBHOOK RECEIVED: Status=${paymentStatus}, PageId=${pageId}, Amount=${withdrawAmount} SC, UserId=${userId}`)

      // Helper function to send redemption email
      const sendRedemptionEmail = async (category, additionalData = {}) => {
        try {
          if (!user || !user.email) {
            console.warn(`⚠️ User ${userId} not found or has no email, skipping email notification`)
            return
          }

          // Fetch CRM template
          const crmTemplate = await CrmTemplateModel.findOne({
            where: { category },
            transaction: sequelizeTransaction
          })

          if (!crmTemplate) {
            console.warn(`⚠️ Email template not found for category: ${category}`)
            return
          }

          // Prepare email data
          const emailData = {
            email: user.email,
            name: user.userName || user.firstName || 'User',
            amount: withdrawAmount.toFixed(2),
            currencyCode: publishCurrency,
            appName: config.get('app.appName'),
            pageId,
            ...additionalData
          }

          // Send email via game engine service
          await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
            email: user.email,
            crmId: crmTemplate.id,
            emailDynamicData: emailData
          })

          console.log(`✅ Email sent successfully: ${category} to ${user.email}`)
        } catch (emailError) {
          console.error(`❌ Failed to send email for category ${category}:`, emailError.message)
          // Don't throw error - email failure shouldn't block the main process
        }
      }

      // Handle different payout statuses according to Breeze documentation
      // NOTE: Balance was already deducted when payout was created (Breezecash recommended flow)
      switch (paymentStatus) {
        case 'CREATED':
          // Payout page created - balance NOT deducted yet (will deduct at PROCESSING)
          transaction.status = TRANSACTION_STATUS.CREATED
          transaction.comments = 'Payout page created successfully. Balance will be deducted when processing starts.'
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
              metadata: { page_id: pageId, balance_already_deducted: true }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal CREATED) failed:', e.message) }
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON()
          }, walletInfo.ownerId)
          return { status: 200, message: 'Payout page created. Balance will be deducted at processing.' }

        case 'PENDING':
          // Handle sub-statuses for PENDING state - balance already deducted
          transaction.status = TRANSACTION_STATUS.PENDING

          if (pendingStatus) {
            switch (pendingStatus) {
              case 'PENDING_USER_CONFIRMATION':
                transaction.comments = 'Waiting for customer to provide payout method and details (balance not deducted yet)'
                break
              case 'PENDING_USER_ONBOARDING':
                transaction.comments = 'Waiting for customer to complete KYC verification (balance not deducted yet)'
                break
              case 'PENDING_INTERNAL_REVIEW':
                transaction.comments = 'Waiting for internal checks to be completed (balance not deducted yet)'
                break
              case 'PENDING_MERCHANT_RELEASE':
                transaction.comments = 'Waiting for merchant to release the payout (balance not deducted yet)'
                break
              default:
                transaction.comments = 'The withdrawal is pending (balance not deducted yet)'
            }
          } else {
            transaction.comments = 'The withdrawal is pending (balance not deducted yet)'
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
          // CRITICAL: Deduct balance NOW - user completed all actions, funds are actually moving
          console.log(`🔄 WEBHOOK: PROCESSING status - Deducting ${withdrawAmount} SC from wallet`)

          // Check if balance already deducted (duplicate webhook protection)
          const alreadyDeducted = transaction.moreDetails?.balanceDeductedAtProcessing === true
          if (alreadyDeducted) {
            console.log(`✅ WEBHOOK: Balance already deducted for transaction ${transaction.transactionId}`)
            return { status: 200, message: 'Transaction already processing with balance deducted.' }
          }

          // Get redemption data for proportional deduction
          const { result: redemptionData, successful: redemptionSuccess } =
            await CalculateRedeemableBalanceService.execute({ userId }, this.context)

          if (!redemptionSuccess) {
            console.error(`❌ WEBHOOK: Failed to calculate redeemable balance for user ${userId}`)
            transaction.comments = 'Processing started but failed to calculate deduction breakdown'
            await transaction.save({ transaction: sequelizeTransaction })
            return { status: 500, message: 'Failed to calculate balance for deduction' }
          }

          // Get wallet sources for deduction
          const processingWalletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          // Deduct balance from wallet
          let deductionBreakdown = []
          try {
            if (processingWalletSources.length > 0) {
              const deductionResult = await deductFromWalletSources({
                amount: withdrawAmount,
                walletSources: processingWalletSources,
                wallet: walletInfo,
                WalletSourceModel,
                transaction: sequelizeTransaction,
                redemptionData
              })
              deductionBreakdown = deductionResult.deductionBreakdown || []
              // Reload wallet to get updated scCoin values
              await walletInfo.reload({ transaction: sequelizeTransaction })
            } else {
              // No wallet sources - simple deduction
              walletInfo.amount = Math.max(0, walletInfo.amount - withdrawAmount)
              await walletInfo.save({ transaction: sequelizeTransaction })
            }

            console.log(`✅ WEBHOOK: Deducted ${withdrawAmount} SC. New balance: ${walletInfo.amount} SC`)

            // Store deduction breakdown in transaction for potential restoration
            transaction.moreDetails = {
              ...transaction.moreDetails,
              deductionBreakdown,
              balanceDeductedAtProcessing: true,
              deductionTimestamp: new Date().toISOString()
            }

          // Note: No email sent for PROCESSING status as it's an interim state
          // Email will be sent when final status (PROCESSED, REFUNDED, etc.) is reached

          } catch (deductError) {
            console.error(`❌ WEBHOOK: Deduction failed at PROCESSING:`, deductError.message)
            transaction.comments = `Processing started but deduction failed: ${deductError.message}`
            await transaction.save({ transaction: sequelizeTransaction })
            return { status: 500, message: 'Failed to deduct balance at PROCESSING status' }
          }

          // Update transaction status
          transaction.status = TRANSACTION_STATUS.PROCESSING
          transaction.comments = 'Breeze is processing the payout. Balance deducted successfully.'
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
              metadata: {
                page_id: pageId,
                balance_deducted_at_processing: true,
                new_balance: walletInfo.amount
              }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal PROCESSING) failed:', e.message) }

          // Emit wallet update with new balance
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)

          // Send email notification
          await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_INITIATED)

          return { status: 200, message: 'Transaction is processing. Balance deducted successfully.' }

        case 'PROCESSED':
          // Funds successfully sent - this is the completion state
          // Balance was already deducted when payout was created, so nothing to deduct here
          if (transaction.status === TRANSACTION_STATUS.COMPLETED) {
            console.log(`✅ WEBHOOK: Transaction ${transaction.transactionId} already marked as completed`)
            return { status: 200, message: 'Transaction already completed.' }
          }

          console.log(`✅ WEBHOOK: Marking transaction as COMPLETED for pageId: ${pageId}`)
          console.log(`✅ WEBHOOK: Funds successfully sent to user ${userId}. Balance was deducted at PROCESSING.`)

          transaction.status = TRANSACTION_STATUS.COMPLETED
          transaction.isSuccess = true
          transaction.comments = 'Funds successfully sent to customer (balance was deducted at PROCESSING status)'
          await transaction.save({ transaction: sequelizeTransaction })

          // Send success email notification
          await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_SUCCESS)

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
              metadata: {
                page_id: pageId,
                balance_deducted_at_processing: true
              }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal PROCESSED) failed:', e.message) }

          // Emit wallet update to close payout page
          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)

          return { status: 200, message: 'Transaction completed successfully.' }

        case 'REFUNDED':
          // Funds rejected by third-party provider (<1% case per Breezecash)
          // Restore balance ONLY if it was already deducted at PROCESSING
          console.log(`⚠️ WEBHOOK: REFUNDED status for pageId ${pageId}`)

          const wasBalanceDeducted = transaction.moreDetails?.balanceDeductedAtProcessing === true

          if (!wasBalanceDeducted) {
            console.log(`✅ WEBHOOK: Balance was never deducted - no restoration needed`)
            transaction.status = TRANSACTION_STATUS.REFUNDED
            transaction.comments = 'Funds rejected by provider (invalid bank account/details). Balance was never deducted.'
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
                metadata: { page_id: pageId, balance_never_deducted: true }
              }, {
                headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
                timeout: 5000
              })
            } catch (e) { console.error('iBankroll publish (withdrawal REFUNDED) failed:', e.message) }

            WalletEmitter.emitUserWalletBalance({
              ...walletInfo.toJSON(),
              closePayoutPage: true
            }, walletInfo.ownerId)
            return { status: 200, message: 'Transaction refunded. Balance was never deducted.' }
          }

          // Balance was deducted - restore it
          console.log(`🔄 WEBHOOK: Restoring ${withdrawAmount} SC to wallet`)

          transaction.status = TRANSACTION_STATUS.REFUNDED
          transaction.comments = 'Funds rejected by provider (invalid bank account/details). Balance has been refunded to wallet.'

          // Extract deduction breakdown from transaction for exact restoration
          const refundDeductionBreakdown = transaction.moreDetails?.deductionBreakdown || null

          if (refundDeductionBreakdown && refundDeductionBreakdown.length > 0) {
            console.log(`💾 WEBHOOK: Found deduction breakdown for ${refundDeductionBreakdown.length} sources`)
          } else {
            console.warn(`⚠️ WEBHOOK: No deduction breakdown found - will use fallback proportional restoration`)
          }

          // Get wallet sources for proper restoration
          const refundWalletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED, WALLET_SOURCE_STATUS.REDEEMED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          // Restore using proper wallet source restoration with deduction breakdown
          try {
            await restoreToWalletSources({
              amount: withdrawAmount,
              walletSources: refundWalletSources,
              wallet: walletInfo,
              WalletSourceModel,
              transaction: sequelizeTransaction,
              deductionBreakdown: refundDeductionBreakdown // Pass for exact restoration
            })

            // Reload wallet to get updated scCoin values
            await walletInfo.reload({ transaction: sequelizeTransaction })

            console.log(`✅ WEBHOOK: Refunded ${withdrawAmount} SC to user ${userId}. New balance: ${walletInfo.amount} SC`)
          } catch (restoreError) {
            console.error(`❌ WEBHOOK: Restoration failed for REFUNDED status:`, restoreError.message)
            // Fallback: simple addition if restoration fails
            walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
            await walletInfo.save({ transaction: sequelizeTransaction })
          }

          await transaction.save({ transaction: sequelizeTransaction })

          // Send failed email notification with refund info
          await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_FAILED)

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
              metadata: {
                page_id: pageId,
                refunded_amount: withdrawAmount,
                new_balance: walletInfo.amount
              }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal REFUNDED) failed:', e.message) }

          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction has been refunded. Balance restored to wallet.' }

        case 'CANCELLED':
          // Payout page cancelled by merchant
          // Restore balance ONLY if it was already deducted at PROCESSING
          console.log(`⚠️ WEBHOOK: CANCELLED status for pageId ${pageId}`)

          const wasCancelBalanceDeducted = transaction.moreDetails?.balanceDeductedAtProcessing === true

          if (!wasCancelBalanceDeducted) {
            console.log(`✅ WEBHOOK: Balance was never deducted - no restoration needed`)
            transaction.status = TRANSACTION_STATUS.CANCELLED
            transaction.comments = 'The payout was cancelled. Balance was never deducted.'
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
                metadata: { page_id: pageId, balance_never_deducted: true }
              }, {
                headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
                timeout: 5000
              })
            } catch (e) { console.error('iBankroll publish (withdrawal CANCELLED) failed:', e.message) }

            WalletEmitter.emitUserWalletBalance({
              ...walletInfo.toJSON(),
              closePayoutPage: true
            }, walletInfo.ownerId)
            return { status: 200, message: 'Transaction cancelled. Balance was never deducted.' }
          }

          // Balance was deducted - restore it
          console.log(`🔄 WEBHOOK: Restoring ${withdrawAmount} SC to wallet`)

          transaction.status = TRANSACTION_STATUS.CANCELLED
          transaction.comments = 'The payout was cancelled. Balance has been restored to wallet.'

          // Extract deduction breakdown from transaction for exact restoration
          const cancelDeductionBreakdown = transaction.moreDetails?.deductionBreakdown || null

          if (cancelDeductionBreakdown && cancelDeductionBreakdown.length > 0) {
            console.log(`💾 WEBHOOK: Found deduction breakdown for ${cancelDeductionBreakdown.length} sources`)
          } else {
            console.warn(`⚠️ WEBHOOK: No deduction breakdown found - will use fallback proportional restoration`)
          }

          // Get wallet sources for proper restoration
          const cancelWalletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED, WALLET_SOURCE_STATUS.REDEEMED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          // Restore using proper wallet source restoration with deduction breakdown
          try {
            await restoreToWalletSources({
              amount: withdrawAmount,
              walletSources: cancelWalletSources,
              wallet: walletInfo,
              WalletSourceModel,
              transaction: sequelizeTransaction,
              deductionBreakdown: cancelDeductionBreakdown // Pass for exact restoration
            })

            // Reload wallet to get updated scCoin values
            await walletInfo.reload({ transaction: sequelizeTransaction })

            console.log(`✅ WEBHOOK: Cancelled - restored ${withdrawAmount} SC to user ${userId}. New balance: ${walletInfo.amount} SC`)
          } catch (restoreError) {
            console.error(`❌ WEBHOOK: Restoration failed for CANCELLED status:`, restoreError.message)
            // Fallback: simple addition if restoration fails
            walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
            await walletInfo.save({ transaction: sequelizeTransaction })
          }

          await transaction.save({ transaction: sequelizeTransaction })

          // Send rejected email notification with refund info
          await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_REJECTED)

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
              metadata: {
                page_id: pageId,
                restored_amount: withdrawAmount,
                new_balance: walletInfo.amount
              }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal CANCELLED) failed:', e.message) }

          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction cancelled. Balance restored to wallet.' }

        case 'EXPIRED':
          // Payout page expired - customer never acted on it
          // Restore balance ONLY if it was already deducted at PROCESSING (rare scenario)
          console.log(`⚠️ WEBHOOK: EXPIRED status for pageId ${pageId}`)

          const wasExpiredBalanceDeducted = transaction.moreDetails?.balanceDeductedAtProcessing === true

          if (!wasExpiredBalanceDeducted) {
            console.log(`✅ WEBHOOK: Balance was never deducted - no restoration needed`)
            transaction.status = TRANSACTION_STATUS.EXPIRED
            transaction.comments = 'The payout page expired before customer completed action. Balance was never deducted.'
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
                metadata: { page_id: pageId, balance_never_deducted: true }
              }, {
                headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
                timeout: 5000
              })
            } catch (e) { console.error('iBankroll publish (withdrawal EXPIRED) failed:', e.message) }

            WalletEmitter.emitUserWalletBalance({
              ...walletInfo.toJSON(),
              closePayoutPage: true
            }, walletInfo.ownerId)
            return { status: 200, message: 'Transaction expired. Balance was never deducted.' }
          }

          // Balance was deducted - restore it (rare edge case)
          console.log(`🔄 WEBHOOK: Restoring ${withdrawAmount} SC to wallet`)

          transaction.status = TRANSACTION_STATUS.EXPIRED
          transaction.comments = 'The payout page expired after processing started. Balance has been restored to wallet.'

          // Extract deduction breakdown from transaction for exact restoration
          const expiredDeductionBreakdown = transaction.moreDetails?.deductionBreakdown || null

          if (expiredDeductionBreakdown && expiredDeductionBreakdown.length > 0) {
            console.log(`💾 WEBHOOK: Found deduction breakdown for ${expiredDeductionBreakdown.length} sources`)
          } else {
            console.warn(`⚠️ WEBHOOK: No deduction breakdown found - will use fallback proportional restoration`)
          }

          // Get wallet sources for proper restoration
          const expiredWalletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED, WALLET_SOURCE_STATUS.REDEEMED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          // Restore using proper wallet source restoration with deduction breakdown
          try {
            await restoreToWalletSources({
              amount: withdrawAmount,
              walletSources: expiredWalletSources,
              wallet: walletInfo,
              WalletSourceModel,
              transaction: sequelizeTransaction,
              deductionBreakdown: expiredDeductionBreakdown // Pass for exact restoration
            })

            // Reload wallet to get updated scCoin values
            await walletInfo.reload({ transaction: sequelizeTransaction })

            console.log(`✅ WEBHOOK: Expired - restored ${withdrawAmount} SC to user ${userId}. New balance: ${walletInfo.amount} SC`)
          } catch (restoreError) {
            console.error(`❌ WEBHOOK: Restoration failed for EXPIRED status:`, restoreError.message)
            // Fallback: simple addition if restoration fails
            walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
            await walletInfo.save({ transaction: sequelizeTransaction })
          }

          await transaction.save({ transaction: sequelizeTransaction })

          // Send rejected email notification with refund info
          await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_REJECTED)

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
              metadata: {
                page_id: pageId,
                restored_amount: withdrawAmount,
                new_balance: walletInfo.amount
              }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (withdrawal EXPIRED) failed:', e.message) }

          WalletEmitter.emitUserWalletBalance({
            ...walletInfo.toJSON(),
            closePayoutPage: true
          }, walletInfo.ownerId)
          return { status: 200, message: 'Transaction expired. Balance restored to wallet.' }

        default:
          console.warn(`⚠️ Unknown payout status: ${paymentStatus}`)
          return { status: 202, message: `Unknown transaction status: ${paymentStatus}` }
      }
    } catch (error) {
      console.error('❌ WEBHOOK ERROR:', error.message)
      console.error('Stack trace:', error.stack)
      return this.addError('RedemptionCallbackError', `Failed to process webhook: ${error.message}`)
    }
  }
}
