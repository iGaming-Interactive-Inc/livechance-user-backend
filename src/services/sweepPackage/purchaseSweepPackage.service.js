import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import axios from 'axios'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    packageId: { type: 'number' }
  },
  required: ['packageId']
}

const constraints = ajv.compile(schema)

/**
 * Service to initiate sweep package purchase via BreezePay
 * @export
 * @class PurchaseSweepPackageService
 * @extends {ServiceBase}
 */
export default class PurchaseSweepPackageService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        SweepPackage: SweepPackageModel,
        User: UserModel,
        PaymentTransaction: PaymentTransactionModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      auth: {
        id: userId
      },
      sequelizeTransaction
    } = this.context

    const { packageId } = this.args

    // Get sweep package details
    const sweepPackage = await SweepPackageModel.findOne({
      where: { id: packageId, status: 'active' },
      transaction: sequelizeTransaction
    })

    if (!sweepPackage) {
      return this.addError('PackageNotFoundErrorType', 'Sweep package not found or inactive')
    }

    // Get user details
    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    })

    if (!user) {
      return this.addError('UserNotFoundErrorType', 'User not found')
    }

    // Get user's primary wallet
    const primaryWallet = await WalletModel.findOne({
      where: { ownerId: userId, primary: true },
      include: [{
        model: CurrencyModel,
        as: 'currency'
      }],
      transaction: sequelizeTransaction
    })

    if (!primaryWallet) {
      return this.addError('WalletNotFoundErrorType', 'Primary wallet not found')
    }

    // Create pending transaction
    const transaction = await PaymentTransactionModel.create({
      actioneeType: 'USER',
      actioneeId: userId,
      amount: sweepPackage.sweepCoin,
      status: 'pending',
      transactionType: 'deposit',
      targetWalletId: primaryWallet.id,
      currencyId: primaryWallet.currencyId,
      paymentMethod: 'breezeCash',
      paymentGateway: 'breezeCash',
      isSuccess: false,
      moreDetails: {
        packageId: sweepPackage.id,
        goldCoin: sweepPackage.goldCoin,
        sweepCoin: parseFloat(sweepPackage.sweepCoin),
        bonusPercentage: parseFloat(sweepPackage.bonusPercentage),
        isPurchase: true
      },
      chargedAmount: parseFloat(sweepPackage.amountInUsd),
      chargeCurrency: 'USD',
    }, {
      transaction: sequelizeTransaction
    })

    try {
      // Create BreezePay payment page
      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payment_pages?livemode=${config.get('breezecash.breezecash_live_mode')}`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const paymentPageData = {
        currency: 'USD',
        amount: parseFloat(sweepPackage.amountInUsd),
        clientReferenceId: transaction.transactionId,
        customer: {
          email: user.email,
          referenceId: user.userName
        },
        successRedirectUrl: `${config.get('user_frontend_app_url')}/purchase-success`,
        failureRedirectUrl: `${config.get('user_frontend_app_url')}/purchase-failed`,
        webhookUrl: `${config.get('user_backend_app_url')}/api/v1/brezze-cash/deposit-callback`
      }

      const response = await axios.post(apiUrl, paymentPageData, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.data && response.data.id) {
        // Update transaction with payment page ID
        transaction.paymentGatewayTxnId = response.data.id
        transaction.moreDetails = {
          ...transaction.moreDetails,
          paymentPageId: response.data.id,
          paymentPageUrl: response.data.hostedPageUrl
        }
        await transaction.save({ transaction: sequelizeTransaction })

        return {
          transactionId: transaction.transactionId,
          paymentPageUrl: response.data.hostedPageUrl,
          paymentPageId: response.data.id,
          packageDetails: {
            amountInUsd: sweepPackage.amountInUsd,
            goldCoin: sweepPackage.goldCoin,
            sweepCoin: sweepPackage.sweepCoin,
            bonusPercentage: sweepPackage.bonusPercentage
          }
        }
      } else {
        return this.addError('PaymentPageCreationFailedErrorType', 'Failed to create payment page')
      }
    } catch (error) {
      console.error('BreezePay Error:', error.response?.data || error.message)
      return this.addError('PaymentGatewayErrorType',
        error.response?.data?.message || 'Payment gateway error occurred')
    }
  }
}
