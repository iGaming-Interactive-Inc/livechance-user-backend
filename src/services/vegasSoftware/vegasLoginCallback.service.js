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
      dbModels: { 
        User: UserModel, 
        Wallet: WalletModel, 
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const { 
      session_id, 
      hash_key 
    } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { session_id, hash_key },
        'login'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for login request')
        this.addError('VegasInvalidHash', 'Hash validation failed')
        return
      }

      // Decode JWT token to get user information
      let decodedToken
      try {
        decodedToken = jwt.verify(session_id, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        this.addError('VegasInvalidSession', 'Invalid or expired session')
        return
      }

      const { id: userId } = decodedToken

      // Find user and validate
      const user = await UserModel.findOne({
        where: { 
          id: userId,
          active: true
        },
        include: [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            required: true,
            where: { primary: true },
            as: 'currency'
          }]
        }],
        transaction: sequelizeTransaction
      })

      if (!user) {
        console.error('User not found or inactive:', userId)
        this.addError('VegasInvalidAccountID', 'User not found or inactive')
        return
      }

      const currency = user.wallets[0].currency.code

      // Get user's wallet for the specified currency
      const userWallet = user.wallets?.find(wallet => wallet.currency?.code === currency)

      if (!userWallet) {
        console.error('User wallet not found for currency:', currency)
        this.addError('VegasInvalidAccount', 'User wallet not found for specified currency')
        return
      }

      // Prepare response according to Vegas Software documentation
      const response = {
        account_id: user.id.toString(),
        session_id: session_id,
        cash: userWallet.amount.toString(),
        currency: currency,
        mode: 'Real',
        username: user.user_name || user.email,
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || ''
      }

      console.log('Login successful for user:', user.id)
      console.log('Current balance:', userWallet.amount)
      console.log('---------======================= VegasLoginCallbackService ---- END =======================---------')

      return response

    } catch (error) {
      console.error('Error in VegasLoginCallbackService:', error)
      
      if (error.name === 'JsonWebTokenError') {
        this.addError('VegasInvalidSession', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        this.addError('VegasInvalidSession', 'Session token expired')
      } else {
        this.addError('VegasTechnicalError', 'Internal server error occurred')
      }
    }
  }
}
