'use strict'

import axios from 'axios'
import config from '../../configs/app.config'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    products: { type: 'array', items: { type: 'object' } },
    billingEmail: { type: 'string' },
    clientReferenceId: { type: 'string' },
    successReturnUrl: { type: 'string' },
    failReturnUrl: { type: 'string' }
  },
  required: [
    'products',
    'billingEmail',
    'clientReferenceId',
    'successReturnUrl',
    'failReturnUrl'
  ]
}

const constraints = ajv.compile(schema)

/**
 * Provides service to create Breeze payment page
 * @class CreatePaymentPageService
 * @extends {ServiceBase}
 */
export default class CreatePaymentPageService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const { products, billingEmail, clientReferenceId, successReturnUrl, failReturnUrl } = this.args

      const apiKey = config.get('breeze.api_key')
      const apiUrl = config.get('breeze.api_url') || 'https://api.breeze.cash/v1'

      const payload = {
        products,
        billingEmail,
        clientReferenceId,
        successReturnUrl,
        failReturnUrl
      }

      const response = await axios.post(`${apiUrl}/payment_pages`, payload, {
        headers: {
          'Content-Type': 'application/json'
        },
        auth: {
          username: apiKey,
          password: ''
        }
      })

      return { paymentPage: response.data }
    } catch (error) {
      console.log('Error creating payment page:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', error.response?.data || error.message)
    }
  }
}
