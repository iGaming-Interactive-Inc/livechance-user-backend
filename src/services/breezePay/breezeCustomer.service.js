import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'

export default class CustomerRequest extends ServiceBase {
  async run () {
    try {
      const {
        dbModels: { User: UserModel },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      const existingUser = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!existingUser) {
        return this.addError('UserNotFound', 'User not found')
      }

      console.log('USER ID:', existingUser.id)

      // const payload = {
      //   referenceId: existingUser.id.toString(),
      //   email: existingUser.email,
      //   firstName: existingUser.firstName || 'John',
      //   middleName: existingUser.middleName || '',
      //   lastName: existingUser.lastName || 'Doe',
      //   dateOfBirth: existingUser.dateOfBirth || '1990-01-01',
      //   address: {
      //     line1: existingUser.addressLine1 || '123 Main Street',
      //     line2: existingUser.addressLine2 || 'Apt 4B',
      //     city: existingUser.city || 'San Francisco',
      //     state: existingUser.state || 'CA',
      //     postalCode: existingUser.postalCode || '94105',
      //     country: existingUser.country || 'US'
      //   },
      //   phoneNumber: existingUser.phone || '+14155552671',
      //   signupAt: new Date(existingUser.createdAt).getTime(),
      //   supportedPaymentMethods: ['FIAT']
      // }

      console.log('USER EMAIL:::::::', typeof (existingUser.email))

      const payload = JSON.stringify({
        referenceId: existingUser.id,
        email: existingUser.email,
        firstName: existingUser.firstName,
        // middleName: 'K',
        lastName: existingUser.lastName,
        dateOfBirth: existingUser.dateOfBirth,
        // address: existingUser.address,
        // address: {
        //   line1: '123 Main Street',
        //   line2: 'Apt 4B',
        //   city: 'San Francisco',
        //   state: 'CA',
        //   postalCode: '94105',
        //   country: 'US'
        // },
        phoneNumber: existingUser.phone,
        signupAt: new Date(existingUser.createdAt).getTime()
        // supportedPaymentMethods: ['FIAT']
      })
      console.log('Payload:;;;;', payload)

      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/customers`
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

        // Update User model
        await UserModel.update(
          { customerId }, // set customerId field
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
