import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
// import { v4 as uuidv4 } from 'uuid'

const schema = {
  type: 'object',
  properties: {
    currencyCode: { type: 'string' },
    // network: { type: 'string' },
    // code: { type: 'string' },
    amount: { type: 'number' }
  },
  required: ['currencyCode', 'amount']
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
        dbModels: { User: UserModel },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      // Fetch user to get email and customerId
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })
      // console.log(this.args, 'Arguments for payment page creation///////////')

      const payload = {
        currency: this.args.currencyCode,
        amount: this.args.amount,
        images: ['https://storage.googleapis.com/breeze-sample-assets/icons/coin.png'],

        // referenceId: existingUser.id,
        // network: this.args.network
        billingEmail: existingUser.email,
        // clientReferenceId: `order-${existingUser.customerId}`,
        clientReferenceId: `order-cus_${userId}_${Date.now()}`,
        customer: {
          referenceId: existingUser.id
        },
        successReturnUrl: 'https://www.livechance.com',
        failReturnUrl: 'https://www.livechance.com'
      }
      // console.log('Payload for payment page:', payload)

      // if (!existingUser || !existingUser.customerId) {
      //   return this.addError('CustomerNotFoundError', 'Customer ID not found for this user')
      // }

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payment_pages`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      const response = await axios.post(apiUrl, payload, { headers })
      // console.log('Breeze Payment Page Response:///////////////', response.data)
      return { data: response.data, successful: true }
    } catch (error) {
      // console.log('===================error', error)

      console.error('Error creating payment page:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', 'Failed to create payment page')
    }
  }
}
