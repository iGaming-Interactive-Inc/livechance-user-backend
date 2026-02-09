import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES, MAX_DAILY_REDEMPTION_AMOUNT, WALLET_SOURCE_STATUS } from '../../libs/constants'
import moment from 'moment'
import { Op } from 'sequelize'
import { v4 as uuidv4 } from 'uuid'
import CalculateRedeemableBalanceService from '../redemption/calculateRedeemableBalance.service'
import { deductFromWalletSources } from '../../helpers/walletSync.helper'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

const schema = {
  type: 'object',
  properties: {
    amount: { type: 'number' },
    currencyCode: { type: 'string' }
    // description: { type: 'string' }
  },
  required: ['amount', 'currencyCode']
}

const constraints = ajv.compile(schema)

/**
 * Service to initiate a payout (withdrawal) for a user
 * @class CreatePayoutService
 * @extends {ServiceBase}
 */
export default class CreatePayoutService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          User: UserModel,
          PaymentTransaction: PaymentTransactionModel,
          Wallet: WalletModel,
          Currency: CurrencyModel,
          WalletSource: WalletSourceModel
        },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      const decimalAmountConvertedIntoCents = +this.args.amount * 100

      // Check daily redemption limit (5000 per day)
      const startOfDay = moment().startOf('day').toDate()
      const endOfDay = moment().endOf('day').toDate()

      // Sum all completed redemptions for today
      const todayRedemptionTotal = await PaymentTransactionModel.sum('amount', {
        where: {
          actioneeId: userId,
          transactionType: TRANSACTION_TYPES.REDEMPTION,
          status: {
            [Op.in]: [TRANSACTION_STATUS.COMPLETED, TRANSACTION_STATUS.PROCESSING, TRANSACTION_STATUS.PENDING, TRANSACTION_STATUS.CREATED]
          },
          transactionDateTime: {
            [Op.between]: [startOfDay, endOfDay]
          }
        },
        transaction: sequelizeTransaction
      }) || 0

      const remainingDailyLimit = MAX_DAILY_REDEMPTION_AMOUNT - todayRedemptionTotal

      if (remainingDailyLimit <= 0) {
        return this.addError('DailyRedemptionLimitExceededError',
          `Daily redemption limit of ${MAX_DAILY_REDEMPTION_AMOUNT} SC has been reached. Please try again tomorrow.`)
      }

      if (+this.args.amount > remainingDailyLimit) {
        return this.addError('DailyRedemptionLimitExceededError',
          `Requested amount exceeds daily limit. You can redeem up to ${remainingDailyLimit.toFixed(2)} SC today. (Daily limit: ${MAX_DAILY_REDEMPTION_AMOUNT} SC)`)
      }

      // Fetch user details
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!existingUser) {
        return this.addError('UserNotFoundError', 'User not found')
      }

      // ========== BREEZECASH RECOMMENDED FLOW: Deduct balance BEFORE calling API ==========

      // Step 1: Check redemption eligibility
      const { result: redemptionData, successful: redemptionSuccess, errors: redemptionErrors } =
        await CalculateRedeemableBalanceService.execute({ userId }, this.context)

      if (!redemptionSuccess || !redemptionData.isEligible) {
        const errorMsg = redemptionErrors && redemptionErrors.length > 0
          ? redemptionErrors[0].message
          : 'Redemption eligibility criteria not met'
        return this.addError('NotEligibleForRedemption', errorMsg)
      }

      // Validate requested amount is within redeemable balance
      if (+this.args.amount > redemptionData.redeemableBalance) {
        return this.addError('InsufficientRedeemableBalance',
          `Insufficient redeemable balance. Available: ${redemptionData.redeemableBalance.toFixed(2)} SC, Requested: ${this.args.amount} SC`)
      }

      console.log(`🔍 REDEMPTION: User ${userId} requesting ${this.args.amount} SC. Redeemable: ${redemptionData.redeemableBalance} SC`)

      // Step 2: Get SC wallet (no deduction yet - will happen at PROCESSING status)
      const scWallet = await WalletModel.findOne({
        where: { ownerId: userId },
        include: [{
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }],
        transaction: sequelizeTransaction
      })

      if (!scWallet) {
        return this.addError('WalletNotFoundError', 'SC wallet not found for this user')
      }

      console.log(`🔍 REDEMPTION: Found wallet with balance: ${scWallet.amount} SC (deduction will occur at PROCESSING status)`)

      // Step 3: Prepare payout payload for Breezecash
      const payload = {
        amount: +decimalAmountConvertedIntoCents,
        fundingCurrency: 'USDC',
        customer: {
          referenceId: existingUser.userName,
          email: existingUser.email
        },
        clientReferenceId: `cus_${userId}_${Date.now()}`,
        releaseMethod: 'AUTOMATIC'
      }

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payout_pages?livemode=${config.get('breezecash.breezecash_live_mode')}`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      let response
      try {
        response = await axios.post(apiUrl, payload, { headers })
      } catch (breezeError) {
        console.error('❌ REDEMPTION: Breezecash API call failed:', breezeError.response?.data || breezeError.message)
        return this.addError('BreezeAPIError',
          `Failed to create payout page with Breezecash. Please try again.`)
      }

      const pageId = response?.data?.data?.id

      if (!pageId) {
        console.error('❌ REDEMPTION: No pageId received from Breezecash')
        return this.addError('BreezeAPIError', 'Invalid response from Breezecash. Balance deduction has been rolled back.')
      }

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        transaction: sequelizeTransaction
      })

      // Create transaction record (balance will be deducted at PROCESSING status)
      const scWalletTransactionObj = {
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: +this.args.amount,
        currency: 'SC',
        sourceWalletId: scWallet.id,
        status: TRANSACTION_STATUS.CREATED,
        paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.REDEMPTION,
        transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
        currencyId: scWallet.currencyId,
        isSuccess: false,
        paymentGatewayTxnId: pageId,
        moreDetails: {
          isRedemption: true,
          sweepCoin: +this.args.amount,
          balanceDeductedAtProcessing: false // Flag to track deduction status
        },
        primaryWalletId: primaryCurrencyWallet.id,
        chargedAmount: +this.args.amount,
        chargeCurrency: this.args.currencyCode,
        receivedCurrency: this.args.currencyCode,
        receivedAmount: +this.args.amount
      }

      const createdTransaction = await PaymentTransactionModel.create(scWalletTransactionObj, { transaction: sequelizeTransaction })

      console.log(`✅ REDEMPTION: Transaction ${createdTransaction.transactionId} created with pageId: ${pageId}`)
      console.log(`💡 REDEMPTION: Balance will be deducted when status reaches PROCESSING`)

      // Non-blocking publish to admin /transactions (iBankroll)
      try {
        const adminBackendUrl = config.get('admin_backend_app_url')
        const basicAuthUsername = config.get('basic_auth.username')
        const basicAuthPassword = config.get('basic_auth.password')
        const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
        const url = `${adminBackendUrl}/api/v1/ibankroll/transactions`

        const payload = {
          transaction_id: createdTransaction.transactionId,
          message_id: uuidv4(),
          user_id: String(userId),
          type: 'withdrawal',
          status: TRANSACTION_STATUS.CREATED,
          amount: +this.args.amount,
          currency: 'SC',
          processed_amount: null,
          processed_currency: null,
          payment_method: 'breezecash',
          payment_provider: 'breezepay',
          transaction_unix_timestamp: Math.floor(Date.now() / 1000),
          metadata: {
            page_id: pageId,
            balance_deduction_deferred: true,
            deduction_at_status: 'PROCESSING'
          },
          chargedAmount: +this.args.amount,
          chargeCurrency: this.args.currencyCode || 'USD'
        }

        await axios.post(url, payload, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${basicAuthToken}`
          },
          timeout: 5000
        })
      } catch (e) {
        console.error('Non-blocking iBankroll publish (withdrawal CREATED) failed:', e.message)
      }

      console.log(`✅ REDEMPTION INITIATED: User ${userId} - Amount: ${this.args.amount} SC - Current Balance: ${scWallet.amount} SC`)

      return {
        data: response.data,
        successful: true,
        message: 'Redemption initiated successfully. Complete the process on the payout page.',
        requestedAmount: +this.args.amount,
        currentBalance: scWallet.amount
      }
    } catch (error) {
      console.error('❌ REDEMPTION ERROR:', error.response?.data || error.message)
      console.error('Stack trace:', error.stack)
      return this.addError('RedemptionError',
        `Failed to process redemption: ${error.message || 'Unknown error occurred'}`)
    }
  }
}
