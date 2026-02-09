import axios from 'axios'
import ServiceBase from '../../libs/serviceBase.js' // optional, if you're following your existing service pattern
import APIError from '../../errors/api.error.js'
import config from '../../configs/app.config'

export default class GetPaymentPageService extends ServiceBase {
  static validationRules = {
    pageId: ['required', 'string']
  };

  async run () {
    try {
      const { pageId } = this.args

      // 🔑 Your Breeze API Key
      // const apiKey = process.env.BREEZE_API_KEY
      // const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payment_pages`
      const apiKey = config.get('breezecash.breezecash_api_key')
      // 🧠 Breeze Endpoint
      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payment_pages/${pageId}?livemode=${config.get('breezecash.breezecash_live_mode')}`

      // const url = `https://api.breeze.cash/v1/payment_pages/${pageId}`

      const response = await axios.get(apiUrl, {
        headers: {
          Accept: 'application/json'
        },
        auth: {
          username: apiKey, // <== Basic Auth (API key as username)
          password: '' // <== blank password
        }
      })

      // ✅ Return response from Breeze
      return {
        success: true,
        message: 'Payment page fetched successfully',
        data: response.data
      }
    } catch (error) {
      console.error('Error fetching payment page:', error?.response?.data || error.message)
      throw new APIError('Failed to fetch payment page details', 500, error?.response?.data)
    }
  }
}
