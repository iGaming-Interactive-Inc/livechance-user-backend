import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import moment from 'moment'
import { PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import { v4 as uuidv4 } from 'uuid'
import CustomerRequest from './breezeCustomer.service'

const schema = {
  type: 'object',
  properties: {
    currencyCode: { type: 'string' },
    // network: { type: 'string' },
    // code: { type: 'string' },
    amount: { type: 'number' },
    packageId: { type: ['string', 'number'] }
  },
  required: ['currencyCode', 'amount', 'packageId']
}

const constraints = ajv.compile(schema)
/**
 * Service to create a payment page for a customer
 * @class CreatePaymentPageService
 * @extends {ServiceBase}
 */
export default class CreatePaymentPageService extends ServiceBase {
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
          SweepPackage: SweepPackageModel
        },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      // Fetch user to get email and customerId
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!existingUser) {
        return this.addError('UserNotFoundError', 'User not found')
      }

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      // Get SweepPackage Details
      const sweepPackage = await SweepPackageModel.findOne({
        where: { id: this.args.packageId },
        transaction: sequelizeTransaction
      })

      if (!sweepPackage) {
        return this.addError('InvalidPackageError', 'The specified sweep package does not exist')
      }

      const payload = {
        lineItems: [
          {
            product: sweepPackage.productId, // REQUIRED
            quantity: 1
          }
        ],
        // currency: this.args.currencyCode,
        // amount: sweepPackage.amountInUsd * 100, // Amount in cents
        images: ['https://storage.googleapis.com/breeze-sample-assets/icons/coin.png'],

        // referenceId: existingUser.id,
        // network: this.args.network
        billingEmail: existingUser.email,
        // clientReferenceId: `order-${existingUser.customerId}`,
        clientReferenceId: `order-cus_${userId}_${Date.now()}`,
        customer: {
          referenceId: existingUser.userName
        },
        // successReturnUrl: 'https://www.livechance.com'
        // failReturnUrl: 'https://www.livechance.com'
      }
      // console.log('Payload for payment page:', payload)

      // if (!existingUser || !existingUser.customerId) {
      //   return this.addError('CustomerNotFoundError', 'Customer ID not found for this user')
      // }

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payment_pages?livemode=${config.get('breezecash.breezecash_live_mode')}`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      let response
      try {
        response = await axios.post(apiUrl, payload, { headers })
      } catch (apiErr) {
        // If customer not found, auto-create and retry once
        if (apiErr.response?.data?.errorMessage === 'Customer not found') {
          console.log('Customer not found on Breeze — auto-creating...')
          await CustomerRequest.execute({ userId }, this.context)
          response = await axios.post(apiUrl, payload, { headers })
        } else {
          throw apiErr
        }
      }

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

      const gcWallet = await WalletModel.findOne({
        where: { ownerId: userId },
        include: [{
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'GC' }
        }],
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      const scWalletTransactionObj = {
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: sweepPackage.sweepCoin,
        targetWalletId: scWallet.id,
        status: TRANSACTION_STATUS.UNPAID,
        paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.DEPOSIT,
        transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
        currencyId: scWallet.currencyId,
        isSuccess: false,
        paymentGatewayTxnId: pageId,
        moreDetails: {
          isPurchase: true,
          packageId: sweepPackage.id,
          sweepCoin: sweepPackage.sweepCoin,
          goldCoin: sweepPackage.goldCoin,
          bonusPercentage: sweepPackage.bonusPercentage
        },
        chargedAmount: sweepPackage.amountInUsd,
        chargeCurrency: this.args.currencyCode,
        primaryWalletId: primaryCurrencyWallet.id,
        chargeCurrency: this.args.currencyCode,
        receivedCurrency: 'SC',
        receivedAmount: sweepPackage.sweepCoin
      }

      const createdTransaction = await PaymentTransactionModel.create(scWalletTransactionObj, { transaction: sequelizeTransaction })

      // Create GC transaction record
      const gcWalletTransactionObj = {
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: sweepPackage.goldCoin,
        targetWalletId: gcWallet.id,
        status: TRANSACTION_STATUS.UNPAID,
        paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.DEPOSIT,
        transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
        currencyId: gcWallet.currencyId,
        isSuccess: false,
        paymentGatewayTxnId: `${pageId}-GC`,
        moreDetails: {
          isPurchase: true,
          packageId: sweepPackage.id,
          sweepCoin: sweepPackage.sweepCoin,
          goldCoin: sweepPackage.goldCoin,
          bonusPercentage: sweepPackage.bonusPercentage,
          relatedScTransaction: createdTransaction.transactionId
        },
        chargedAmount: sweepPackage.amountInUsd,
        chargeCurrency: this.args.currencyCode,
        primaryWalletId: primaryCurrencyWallet.id,
        receivedCurrency: 'GC',
        receivedAmount: sweepPackage.goldCoin
      }

      await PaymentTransactionModel.create(gcWalletTransactionObj, { transaction: sequelizeTransaction })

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
          type: 'deposit',
          status: 'CREATED',
          amount: sweepPackage.sweepCoin,
          currency: 'SC',
          processed_amount: null,
          processed_currency: null,
          payment_method: 'breezecash',
          payment_provider: 'breezepay',
          transaction_unix_timestamp: Math.floor(Date.now() / 1000),
          metadata: {
            page_id: pageId,
            package_id: sweepPackage.id,
            sweep_coin: sweepPackage.sweepCoin,
            gold_coin: sweepPackage.goldCoin,
            bonus_percentage: sweepPackage.bonusPercentage
          },
          chargedAmount: sweepPackage.amountInUsd,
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
        console.error('Non-blocking iBankroll publish (deposit CREATED) failed:', e.message)
        if (e.response) {
          console.error('iBankroll publish error details:', {
            status: e.response.status,
            statusText: e.response.statusText,
            url: e.config?.url,
            data: e.response.data
          })
        }
      }

      return { data: response.data, successful: true }
    } catch (error) {
      console.log('===================error', error)

      console.error('Error creating payment page:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', 'Failed to create payment page')
    }
  }
}
