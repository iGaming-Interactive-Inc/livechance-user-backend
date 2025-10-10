import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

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
        dbModels: { User: UserModel },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      // Fetch user details
      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!existingUser || !existingUser.customerId) {
        return this.addError('CustomerNotFoundError', 'Customer ID not found for this user')
      }

      // ✅ Prepare payout payload
      const payload = {
        amount: this.args.amount, // e.g. 5000 (in smallest currency unit)
        fundingCurrency: this.args.currencyCode, // e.g. "USD"
        customer: {
          referenceId: existingUser.id,
          email: existingUser.email
        },
        clientReferenceId: '20230915123456', // Unique reference for this payout
        // clientReferenceId: '<unique client reference ID>',
        releaseMethod: 'AUTOMATIC',
        // referenceId: `payout-${Date.now()}`,
        // description: this.args.description || 'User withdrawal payout',
        // customer: {
        //   id: existingUser.customerId
        // },
        successReturnUrl: 'https://www.livechance.com',
        failReturnUrl: 'https://www.livechance.com'
      }

      console.log('Payout Payload:=========', payload)

      // ✅ API call setup
      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payouts`
      const apiKey = config.get('breezecash.breezecash_api_key')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
      }

      // ✅ Make request to Breeze API
      const response = await axios.post(apiUrl, payload, { headers })

      console.log('✅ Breeze Payout Response:======', response)

      return { data: response.data, successful: true }
    } catch (error) {
      console.error('❌ Error creating payout:===============', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', 'Failed to create payout')
    }
  }
}
