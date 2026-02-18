import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import config from '../../configs/app.config'
import { Op } from 'sequelize'
import {
  MINIMUM_REDEMPTION_AMOUNT,
  WALLET_SOURCE_STATUS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  PAYMENT_METHODS,
  PAYMENT_GATEWAY
} from '../../libs/constants'
import { getTotalRedeemable, calculateRedeemableBreakdown } from '../../helpers/walletSync.helper'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    amount: { type: 'number', minimum: MINIMUM_REDEMPTION_AMOUNT }
  },
  required: ['amount']
}

const constraints = ajv.compile(schema)

/**
 * Service to initiate instant SC redemption via BreezePay
 * User clicks redeem → BreezePay payout page → User withdraws to bank (1 SC = 1 USD)
 *
 * @export
 * @class InitiateBreezepayRedemptionService
 * @extends {ServiceBase}
 */
export default class InitiateBreezepayRedemptionService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        PaymentTransaction: PaymentTransactionModel,
        User: UserModel,
        SystemSettings: SystemSettingsModel
      },
      auth: {
        id: userId
      },
      sequelizeTransaction
    } = this.context

    const { amount } = this.args

    // Validate minimum amount
    if (amount < MINIMUM_REDEMPTION_AMOUNT) {
      return this.addError('InsufficientRedemptionAmountErrorType',
        `Minimum redemption amount is ${MINIMUM_REDEMPTION_AMOUNT} SC`)
    }

    // Get user details
    const user = await UserModel.findByPk(userId, {
      transaction: sequelizeTransaction
    })

    if (!user) {
      return this.addError('UserNotFoundErrorType', 'User not found')
    }

    // Get user's SC wallet
    const scWallet = await WalletModel.findOne({
      where: { ownerId: userId, primary: false },
      include: [
        {
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }
      ],
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })

    if (!scWallet) {
      return this.addError('WalletNotFoundErrorType', 'SC wallet not found')
    }

    // Get all active AND completed wallet sources
    // COMPLETED sources have met playthrough requirements and are eligible for redemption
    const walletSources = await WalletSourceModel.findAll({
      where: {
        userId,
        walletId: scWallet.id,
        status: {
          [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
        }
      },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
      transaction: sequelizeTransaction
    })

    if (walletSources.length === 0) {
      return this.addError('NoEligibleSourcesErrorType', 'No eligible wallet sources found for redemption')
    }

    // Calculate total redeemable amount
    const breakdown = calculateRedeemableBreakdown(walletSources)
    const totalRedeemable = getTotalRedeemable(breakdown)

    // Validate requested amount against redeemable balance
    if (amount > totalRedeemable) {
      return this.addError('InsufficientRedeemableBalanceErrorType',
        `Insufficient redeemable balance. Available: ${totalRedeemable} SC, Requested: ${amount} SC`)
    }

    // Read payout release mode from system_settings
    const systemSettings = await SystemSettingsModel.findOne({
      transaction: sequelizeTransaction
    })
    const siteReleaseMode = systemSettings?.payoutReleaseMethod || 'MANUAL'

    // Create pending transaction
    const transactionId = `redeem_${userId}_${Date.now()}`

    const transaction = await PaymentTransactionModel.create({
      transactionId,
      userId,
      amount,
      currencyCode: 'SC',
      status: TRANSACTION_STATUS.PENDING,
      transactionType: TRANSACTION_TYPES.WITHDRAW,
      paymentMethod: PAYMENT_METHODS.BREEZEPAY || 'breezepay',
      paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
      sourceWalletId: scWallet.id,
      moreDetails: {
        redeemableBreakdown: {
          psc: breakdown.psc.redeemable,
          wsc: breakdown.wsc.redeemable,
          bsc: breakdown.bsc.redeemable
        },
        requestedAmount: amount,
        conversionRate: 1, // 1 SC = 1 USD
        amountUSD: amount,
        balanceDeducted: false,
        siteReleaseMode
      }
    }, { transaction: sequelizeTransaction })

    // Call BreezePay API to create payout page
    try {
      const payload = {
        amount: amount * 100, // Convert to cents (150 SC = 15000 cents = $150)
        fundingCurrency: 'USD',
        customer: {
          referenceId: user.id.toString(),
          email: user.email
        },
        clientReferenceId: transactionId,
        releaseMethod: 'MANUAL',
        successReturnUrl: `${config.get('user_frontend_app_url')}/profile?redemption=success`,
        failureReturnUrl: `${config.get('user_frontend_app_url')}/profile?redemption=failed`
      }

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payout_pages?livemode=${config.get('breezecash.breezecash_live_mode')}`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      const response = await axios.post(apiUrl, payload, { headers })

      const { id: payoutPageId, url: payoutUrl } = response.data

      // Update transaction with BreezePay payout page ID
      await transaction.update({
        paymentGatewayTxnId: payoutPageId
      }, { transaction: sequelizeTransaction })

      return {
        success: true,
        payoutUrl,
        transactionId,
        payoutPageId,
        amount,
        amountUSD: amount,
        message: 'Payout page created successfully. Redirect user to complete withdrawal.',
        breakdown: {
          psc: breakdown.psc.redeemable,
          wsc: breakdown.wsc.redeemable,
          bsc: breakdown.bsc.redeemable
        }
      }
    } catch (error) {
      console.error('BreezePay API Error:', error.response?.data || error.message)

      // Mark transaction as failed
      await transaction.update({
        status: TRANSACTION_STATUS.FAILED,
        comments: `BreezePay API error: ${error.message}`
      }, { transaction: sequelizeTransaction })

      return this.addError('BreezePayErrorType',
        'Failed to create payout page. Please try again later.')
    }
  }
}
