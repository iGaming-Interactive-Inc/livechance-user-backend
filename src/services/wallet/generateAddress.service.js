import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import Coinpayments from 'coinpayments'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    currencyCode: { type: 'string' },
    currencyId: { type: 'integer' }
  },
  required: ['currencyCode', 'currencyId']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to generate user wallet address for a coin
 * @class CreateUserAddressService
 * @extends {ServiceBase}
 */
export default class GenerateAddressService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { Wallet: WalletModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const walletObj = {
      currencyCode: this.args.currencyCode,
      currencyId: this.args.currencyId
    }

    const wallet = await WalletModel.findOne({
      where: { ownerId: userId, currencyId: walletObj.currencyId },
      transaction: sequelizeTransaction
    })

    if (wallet.walletAddress) {
      return wallet
      // return this.addError('WalletAddressAlreadyExistsErrorType')
    }

    const ipnUrl = `${config.get('user_backend_app_url')}/api/v1/coin-payment/deposit-callback`

    // const ipnUrl = 'https://60e0-2401-4900-1c19-c8b7-fdee-c519-8d32-76f5.in.ngrok.io/
    // `${config.get('user_frontend_app_url')}/api/v1/coin-payment/deposit-callback'`

    const options = {
      key: config.get('coin_payments.public_key'),
      secret: config.get('coin_payments.secret')
    }

    const client = new Coinpayments(options)

    const callbackConfig = {
      currency: walletObj.currencyCode,
      ipn_url: ipnUrl
    }

    const callbackDetail = await client.getCallbackAddress(callbackConfig)
    // save this callback detail in the database.
    if (!callbackDetail) {
      return this.addError('GenerateAddressErrorType')
    }

    await wallet.update({ walletAddress: callbackDetail.address }, {
      transaction: sequelizeTransaction
    })

    return wallet
  }
}
