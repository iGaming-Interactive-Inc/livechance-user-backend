import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'

export default class CustomerRequest extends ServiceBase {
  async run () {
    try {
      const {
        dbModels: { User: UserModel },
        sequelizeTransaction
      } = this.context

      const userId = this.args.userId || this.context.auth.id

      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!existingUser) {
        return this.addError('UserNotFound', 'User not found')
      }

      const address = {
        line1: existingUser.addressLine1 || '123 Main Street',
        city: existingUser.city || 'San Francisco',
        state: existingUser.state || 'CA',
        postalCode: existingUser.postalCode || '94105',
        country: 'US'
      }
      if (existingUser.addressLine2) {
        address.line2 = existingUser.addressLine2
      }

      const payload = JSON.stringify({
        referenceId: existingUser.userName,
        email: existingUser.email,
        firstName: existingUser.firstName || 'Test',
        lastName: existingUser.lastName || 'User',
        dateOfBirth: existingUser.dateOfBirth || '1990-01-01',
        address,
        phoneNumber: existingUser.phone || '+14155551234',
        signupAt: new Date(existingUser.createdAt).getTime()
      })

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/customers?livemode=${config.get('breezecash.breezecash_live_mode')}`
      const apiKey = config.get('breezecash.breezecash_api_key')
      const encodedAuth = Buffer.from(`${apiKey}:`).toString('base64')

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Basic ${encodedAuth}`
      }

      const channelResponse = await axios.post(apiUrl, payload, { headers })
      console.log('Breeze Response:11', channelResponse.data.data.id)
      if (channelResponse.data?.data?.id) {
        const customerId = channelResponse.data.data.id
        console.log('Customer ID from Breeze:', customerId)

        await UserModel.update(
          { customerId },
          { where: { id: userId }, transaction: sequelizeTransaction } // update for the correct user
        )

        console.log(`Customer ID ${customerId} saved for user ${userId}`)
      }
      return {
        successful: true,
        data: channelResponse.data
      }
    } catch (error) {
      console.log('Error occurred:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType', 'Something went wrong while creating customer')
    }
  }
}
