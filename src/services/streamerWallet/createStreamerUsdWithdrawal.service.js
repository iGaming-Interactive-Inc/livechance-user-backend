import axios from 'axios'
import moment from 'moment'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import {
  PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS,
  TRANSACTION_TYPES, USER_TYPES, MINIMUM_STREAMER_WITHDRAWAL_AMOUNT
} from '../../libs/constants'
import { roundMoney } from '../breezePay/helpers/balanceManager'
import CustomerRequest from '../breezePay/breezeCustomer.service'
import { publishWithdrawalEvent } from '../breezePay/helpers/iBankrollPublisher'

const schema = {
  type: 'object',
  properties: {
    amount: { type: 'number' }
  },
  required: ['amount']
}

const constraints = ajv.compile(schema)

export default class CreateStreamerUsdWithdrawalService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          User: UserModel,
          PaymentTransaction: PaymentTransactionModel,
          Wallet: WalletModel
        },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      const requestedAmount = roundMoney(+this.args.amount)
      const amountInCents = Math.round(requestedAmount * 100)

      // ---- 1. Validate minimum withdrawal ----
      if (requestedAmount < MINIMUM_STREAMER_WITHDRAWAL_AMOUNT) {
        return this.addError('MinimumAmountNotMetErrorType',
          `Minimum withdrawal amount is $${MINIMUM_STREAMER_WITHDRAWAL_AMOUNT}`)
      }

      // ---- 2. Lock the user row to serialize concurrent requests ----
      await UserModel.findOne({
        where: { id: userId },
        lock: sequelizeTransaction.LOCK.UPDATE,
        transaction: sequelizeTransaction
      })

      // ---- 3. Fetch user ----
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })
      if (!existingUser) {
        return this.addError('UserNotExistsErrorType', 'User not found')
      }

      // ---- 4. Get USD wallet (currencyId: 3) with lock — validate balance but do NOT deduct ----
      // Deduction happens later at PENDING_MERCHANT_RELEASE via the withdrawal callback,
      // matching the SC withdrawal flow. The USD wallet has no WalletSource records, so
      // handleMerchantRelease falls back to simple wallet.amount subtraction.
      const usdWallet = await WalletModel.findOne({
        where: { ownerId: userId, currencyId: 3 },
        lock: sequelizeTransaction.LOCK.UPDATE,
        transaction: sequelizeTransaction
      })

      if (!usdWallet) {
        return this.addError('NoWalletFoundErrorType', 'USD wallet not found for this user')
      }

      if (usdWallet.amount < requestedAmount) {
        return this.addError('NotEnoughBalanceErrorType',
          `Wallet balance ($${usdWallet.amount.toFixed(2)}) is less than requested amount ($${requestedAmount})`)
      }

      // ---- 5. Call Breeze API to create payout page (MANUAL release) ----
      const payload = {
        amount: amountInCents,
        fundingCurrency: 'USDC',
        customer: {
          referenceId: existingUser.userName,
          email: existingUser.email
        },
        clientReferenceId: `streamer_${userId}_${Date.now()}`,
        releaseMethod: 'MANUAL'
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
          throw new Error('Failed to create payout page with Breezecash. Please try again.')
        }
      }

      const pageId = response?.data?.data?.id
      if (!pageId) {
        console.error('No pageId received from Breezecash')
        throw new Error('Invalid response from Breezecash.')
      }

      // ---- 6. Create transaction record (CREATED status, balance NOT deducted) ----
      const createdTransaction = await PaymentTransactionModel.create({
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: requestedAmount,
        currency: 'USD',
        sourceWalletId: usdWallet.id,
        status: TRANSACTION_STATUS.CREATED,
        paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.REDEMPTION,
        transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
        currencyId: 3,
        isSuccess: false,
        paymentGatewayTxnId: pageId,
        moreDetails: {
          balanceDeducted: false,
          walletType: 'streamer_usd',
          siteReleaseMode: 'MANUAL'
        },
        chargedAmount: requestedAmount,
        chargeCurrency: 'USD',
        receivedCurrency: 'USD',
        receivedAmount: requestedAmount
      }, { transaction: sequelizeTransaction })

      // ---- 7. Publish to iBankroll ----
      await publishWithdrawalEvent({
        transaction: createdTransaction,
        userId,
        status: TRANSACTION_STATUS.CREATED,
        amount: requestedAmount,
        currency: 'USD',
        pageId,
        metadata: {
          balance_deducted_at_creation: false,
          site_release_mode: 'MANUAL',
          payment_method: 'breezecash',
          payment_provider: 'breezepay',
          wallet_type: 'streamer_usd',
          chargedAmount: requestedAmount,
          chargeCurrency: 'USD'
        }
      })

      return {
        data: response.data,
        successful: true,
        message: 'Streamer USD withdrawal initiated. Complete the process on the payout page.',
        requestedAmount,
        currentBalance: usdWallet.amount
      }
    } catch (error) {
      console.error('Streamer USD withdrawal error:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType',
        `Failed to process withdrawal: ${error.message || 'Unknown error occurred'}`)
    }
  }
}
