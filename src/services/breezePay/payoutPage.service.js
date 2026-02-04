import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES, MAX_DAILY_REDEMPTION_AMOUNT } from '../../libs/constants'
import moment from 'moment'
import { Op } from 'sequelize'
import { v4 as uuidv4 } from 'uuid'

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
          Currency: CurrencyModel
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

      // ✅ Prepare payout payload
      const payload = {
        amount: +decimalAmountConvertedIntoCents, // e.g. 5000 (in smallest currency unit)
        fundingCurrency: 'USDC', // e.g. "USD In Cents"
        customer: {
          referenceId: existingUser.userName,
          email: existingUser.email
        },
        clientReferenceId: `cus_${userId}_${Date.now()}`,
        releaseMethod: 'AUTOMATIC',
        // successReturnUrl: 'https://www.livechance.com'
        // failureReturnUrl: 'https://www.livechance.com'
      }

      // if (!existingUser || !existingUser.customerId) {
      //   return this.addError('CustomerNotFoundError', 'Customer ID not found for this user')
      // }

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payout_pages?livemode=false`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      const response = await axios.post(apiUrl, payload, { headers })

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      const pageId = response?.data?.data?.id

      // Get SC and GC wallets
      const scWallet = await WalletModel.findOne({
        where: { ownerId: userId },
        include: [{
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }],
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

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
          sweepCoin: +this.args.amount
        },
        primaryWalletId: primaryCurrencyWallet.id,
        chargedAmount: +this.args.amount,
        chargeCurrency: this.args.currencyCode,
        receivedCurrency: this.args.currencyCode,
        receivedAmount: +this.args.amount
      }

      const createdTransaction = await PaymentTransactionModel.create(scWalletTransactionObj, { transaction: sequelizeTransaction })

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
          status: 'CREATED',
          amount: +this.args.amount,
          currency: 'SC',
          processed_amount: null,
          processed_currency: null,
          payment_method: 'breezecash',
          payment_provider: 'breezepay',
          transaction_unix_timestamp: Math.floor(Date.now() / 1000),
          metadata: { page_id: pageId },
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

      return { data: response.data, successful: true }
    } catch (error) {
      console.error('Error creating payout:=', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', 'Failed to create payout')
    }
  }
}
