import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import {
  PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS,
  TRANSACTION_TYPES, USER_TYPES, MAX_DAILY_REDEMPTION_AMOUNT,
  WALLET_SOURCE_STATUS
} from '../../libs/constants'
import moment from 'moment'
import { Op } from 'sequelize'
import CalculateRedeemableBalanceService from '../redemption/calculateRedeemableBalance.service'
import { deductFromWalletSources } from '../../helpers/walletSync.helper'
import { publishWithdrawalEvent } from './helpers/iBankrollPublisher'
import { roundMoney, safeSub } from './helpers/balanceManager'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import CustomerRequest from './breezeCustomer.service'

const schema = {
  type: 'object',
  properties: {
    amount: { type: 'number' },
    currencyCode: { type: 'string' }
  },
  required: ['amount', 'currencyCode']
}

const constraints = ajv.compile(schema)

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

      const requestedAmount = roundMoney(+this.args.amount)
      const amountInCents = Math.round(requestedAmount * 100)

      // ---- 1. Lock the user row to serialize concurrent requests ----
      await UserModel.findOne({
        where: { id: userId },
        lock: sequelizeTransaction.LOCK.UPDATE,
        transaction: sequelizeTransaction
      })

      // ---- 2. Check daily redemption limit ----
      const startOfDay = moment().startOf('day').toDate()
      const endOfDay = moment().endOf('day').toDate()

      const todayRedemptionTotal = await PaymentTransactionModel.sum('amount', {
        where: {
          actioneeId: userId,
          transactionType: TRANSACTION_TYPES.REDEMPTION,
          status: {
            [Op.in]: [
              TRANSACTION_STATUS.CREATED,
              TRANSACTION_STATUS.PENDING,
              TRANSACTION_STATUS.PROCESSING,
              TRANSACTION_STATUS.COMPLETED
            ]
          },
          transactionDateTime: {
            [Op.between]: [startOfDay, endOfDay]
          }
        },
        transaction: sequelizeTransaction
      }) || 0

      const remainingDailyLimit = roundMoney(MAX_DAILY_REDEMPTION_AMOUNT - todayRedemptionTotal)

      if (remainingDailyLimit <= 0) {
        return this.addError('DailyRedemptionLimitExceededError',
          `Daily redemption limit of ${MAX_DAILY_REDEMPTION_AMOUNT} SC has been reached. Please try again tomorrow.`)
      }

      if (requestedAmount > remainingDailyLimit) {
        return this.addError('DailyRedemptionLimitExceededError',
          `Requested amount exceeds daily limit. You can redeem up to ${remainingDailyLimit.toFixed(2)} SC today.`)
      }

      // ---- 3. Fetch user ----
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })
      if (!existingUser) {
        return this.addError('UserNotExistsErrorType', 'User not found')
      }

      // ---- 4. Check redemption eligibility ----
      const { result: redemptionData, successful: redemptionSuccess, errors: redemptionErrors } =
        await CalculateRedeemableBalanceService.execute({ userId }, this.context)

      if (!redemptionSuccess || !redemptionData.isEligible) {
        const errorMsg = redemptionErrors?.length > 0
          ? redemptionErrors[0].message
          : 'Redemption eligibility criteria not met'
        return this.addError('NotEligibleForRedemption', errorMsg)
      }

      if (requestedAmount > redemptionData.redeemableBalance) {
        return this.addError('NotEnoughBalanceErrorType',
          `Insufficient redeemable balance. Available: ${redemptionData.redeemableBalance.toFixed(2)} SC, Requested: ${requestedAmount} SC`)
      }

      // ---- 5. Get SC wallet (with lock) ----
      const scWallet = await WalletModel.findOne({
        where: { ownerId: userId },
        include: [{
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }],
        lock: sequelizeTransaction.LOCK.UPDATE,
        transaction: sequelizeTransaction
      })

      if (!scWallet) {
        return this.addError('NoWalletFoundErrorType', 'SC wallet not found for this user')
      }

      if (scWallet.amount < requestedAmount) {
        return this.addError('NotEnoughBalanceErrorType',
          `Wallet balance (${scWallet.amount.toFixed(2)} SC) is less than requested amount (${requestedAmount} SC)`)
      }

      // ---- 6. DEDUCT BALANCE IMMEDIATELY ----
      const walletSources = await WalletSourceModel.findAll({
        where: {
          walletId: scWallet.id,
          status: { [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED] }
        },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
        transaction: sequelizeTransaction
      })

      let deductionBreakdown = []
      if (walletSources.length > 0) {
        const result = await deductFromWalletSources({
          amount: requestedAmount,
          walletSources,
          wallet: scWallet,
          WalletSourceModel,
          transaction: sequelizeTransaction,
          redemptionData
        })
        deductionBreakdown = result.deductionBreakdown || []
        await scWallet.reload({ transaction: sequelizeTransaction })
      } else {
        scWallet.amount = safeSub(scWallet.amount, requestedAmount)
        await scWallet.save({ transaction: sequelizeTransaction })
      }

      // ---- 7. Call Breeze API to create payout page ----
      // If this fails, the sequelizeTransaction rolls back and balance is restored
      const payload = {
        amount: amountInCents,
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
        // If customer not found, auto-create and retry once
        if (breezeError.response?.data?.errorMessage === 'Customer not found') {
          console.log('Customer not found on Breeze — auto-creating...')
          await CustomerRequest.execute({ userId }, this.context)
          response = await axios.post(apiUrl, payload, { headers })
        } else {
          console.error('Breezecash API call failed:', breezeError.response?.data || breezeError.message)
          // Throw to trigger sequelizeTransaction rollback — balance deduction is undone
          throw new Error('Failed to create payout page with Breezecash. Please try again.')
        }
      }

      const pageId = response?.data?.data?.id
      if (!pageId) {
        console.error('No pageId received from Breezecash')
        throw new Error('Invalid response from Breezecash.')
      }

      // ---- 8. Get primary wallet for transaction record ----
      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        transaction: sequelizeTransaction
      })

      // ---- 9. Create transaction record (CREATED status, balance already deducted) ----
      const createdTransaction = await PaymentTransactionModel.create({
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: requestedAmount,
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
          sweepCoin: requestedAmount,
          balanceDeducted: true,
          deductionBreakdown,
          deductionTimestamp: new Date().toISOString()
        },
        primaryWalletId: primaryCurrencyWallet?.id,
        chargedAmount: requestedAmount,
        chargeCurrency: this.args.currencyCode,
        receivedCurrency: this.args.currencyCode,
        receivedAmount: requestedAmount
      }, { transaction: sequelizeTransaction })

      // ---- 10. Emit wallet update so UI shows reduced balance ----
      WalletEmitter.emitUserWalletBalance({
        ...scWallet.toJSON()
      }, userId)

      // ---- 11. Publish to iBankroll ----
      await publishWithdrawalEvent({
        transaction: createdTransaction,
        userId,
        status: TRANSACTION_STATUS.CREATED,
        amount: requestedAmount,
        currency: 'SC',
        pageId,
        metadata: {
          balance_deducted_at_creation: true,
          payment_method: 'breezecash',
          payment_provider: 'breezepay',
          chargedAmount: requestedAmount,
          chargeCurrency: this.args.currencyCode || 'USD'
        }
      })

      return {
        data: response.data,
        successful: true,
        message: 'Redemption initiated. Balance has been deducted. Complete the process on the payout page.',
        requestedAmount,
        currentBalance: scWallet.amount
      }
    } catch (error) {
      console.error('Redemption error:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType',
        `Failed to process redemption: ${error.message || 'Unknown error occurred'}`)
    }
  }
}
