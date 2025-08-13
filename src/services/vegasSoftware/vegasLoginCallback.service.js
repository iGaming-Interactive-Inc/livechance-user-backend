import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    session_id: { type: 'string' },
    hash_key: { type: 'string' }
  },
  required: ['session_id', 'hash_key']
}

const constraints = ajv.compile(schema)

export default class VegasLoginCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasLoginCallbackService ---- START =======================---------')

    const {
      dbModels: { User: UserModel, Wallet: WalletModel, Currency: CurrencyModel },
      sequelizeTransaction
    } = this.context

    const { session_id, hash_key } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { session_id, hash_key },
        'login'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for login request')
        return this.addError('InvalidHashError', 'Hash validation failed')
      }
      // Decode JWT token to get user information
      let decodedToken
      try {
        decodedToken = jwt.verify(session_id, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        return this.addError('InvalidSessionError', 'Invalid or expired session')
      }

      const { id, email } = decodedToken

      // Find user and validate
      const user = await UserModel.findOne({
        where: { 
          id: id,
          active: true
        },
        include: [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            required: true,
            as: 'currency',
            where: {
              primary: true
            }
          }]
        }],
        transaction: sequelizeTransaction
      })
      if (!user) {
        console.error('User not found or inactive:', id)
        return this.addError('UserNotFoundError', 'User not found or inactive')
      }

      const currency = user.wallets[0].currency.code
      // Get user's wallet for the specified currency
      const userWallet = user.wallets?.find(wallet => wallet.currency?.code === currency)

      if (!userWallet) {
        console.error('User wallet not found for currency:', currency)
        return this.addError('WalletNotFoundError', 'User wallet not found for specified currency')
      }

      // Prepare response according to Vegas Software documentation
      const response = {
        username: user.userName || user.id.toString(),
        currency: currency,
        account_id: user.id.toString()
      }

      console.log('Login successful for user:', user.id)
      console.log('---------======================= VegasLoginCallbackService ---- END =======================---------')

      return response

    } catch (error) {
      console.error('Error in VegasLoginCallbackService:', error)
      
      if (error.name === 'JsonWebTokenError') {
        return this.addError('InvalidSessionError', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        return this.addError('SessionExpiredError', 'Session token expired')
      } else {
        return this.addError('InternalError', 'Internal server error')
      }
    }
  }
}
