import axios from 'axios'
// import { Op } from 'sequelize'
import config from '../../configs/app.config'
import { createSignature } from '../../helpers/cryptoPaySignature.helper'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

// createSignature
const schema = {
  type: 'object',
  properties: {
    currencyId: { type: 'string' },
    network: { type: 'string' },
    code: { type: 'string' }
  },
  required: ['currencyId', 'network', 'code']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to create user wallet
 * @class CreateWalletService
 * @extends {ServiceBase}
 */
export default class GenerateAddressService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: { Currency: CurrencyModel, Wallet: WalletModel },
        auth: { id: userId }
      } = this.context

      const Obj = {
        currencyId: this.args.currencyId,
        code: this.args.code,
        network: this.args.network
      }

      const apiKey = config.get('cryptopay.cryptopay_api_key')
      // const apiSecret = config.get('cryptopay.cryptopay_api_secret_key')
      const primaryCurrency = await CurrencyModel.findOne({
        where: { primary: true }
      })

      const existingWallet = await WalletModel.findOne({
        where: {
          ownerId: userId,
          network: Obj.network
        },
        include: [
          {
            model: CurrencyModel,
            as: 'currency',
            where: {
              id: Obj.currencyId
            }
          }
        ]
      })

      const data = JSON.stringify({
        name: existingWallet.currency.name,
        pay_currency: existingWallet.currency.code,
        network: existingWallet.network,
        receiver_currency: primaryCurrency.code
      })

      const date = new Date().toISOString()
      const signature = await createSignature(data, 'POST', '/api/channels', date)

      const channelResponse = await axios.post(
        `${config.get('cryptopay.cryptopay_api_url')}/api/channels`,
        // 'https://business-sandbox.cryptopay.me/api/channels',
        data,
        {
          headers: {
            Authorization: 'HMAC ' + apiKey + ':' + signature,
            Date: date,
            'content-type': 'application/json'
          }
        }
      )

      const address = channelResponse.data.data.address
      const network = channelResponse.data.data.network

      await WalletModel.update(
        {
          walletAddress: address,
          network: network
        },
        {
          where: {
            currencyId: Obj.currencyId,
            ownerId: userId,
            network: Obj.network
          }
        }
      )

      return { wallet: channelResponse.data }
    } catch (error) {
      console.log('Error occurred:', error)
      return this.addError('SomethingWentWrongErrorType', 'Something went wrong')
    }
  }
}
