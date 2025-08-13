import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    account_id: { type: 'string' },
    session_id: { type: 'string' },
    game_config_id: { type: ['number', 'string'] },
    hash_key: { type: 'string' }
  },
  required: ['session_id', 'hash_key']
}

const constraints = ajv.compile(schema)

export default class VegasGetBalanceCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasGetBalanceCallbackService ---- START =======================---------')

    const {
      dbModels: { User: UserModel, Wallet: WalletModel, Currency: CurrencyModel },
      sequelizeTransaction
    } = this.context

    const { account_id, session_id, game_config_id, hash_key } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { account_id, session_id, game_config_id, hash_key },
        'balance'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for balance request')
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
      const { id: userId } = decodedToken

      // Validate account_id matches the user from token
      if (account_id && account_id !== userId.toString()) {
        console.error('Account ID mismatch:', account_id, 'vs', userId)
        return this.addError('AccountMismatchError', 'Account ID mismatch')
      }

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
        cash: userWallet.amount.toString(),
        currency: currency,
        account_id: user.id.toString(),
        session_id: session_id,
        mode: 'Real' // Default to real money mode
      }

      // Add additional balance types if available
      if (userWallet.goldCoins !== undefined) {
        response.gold_coins = userWallet.goldCoins.toString()
      }

      if (userWallet.sweepCoins !== undefined) {
        response.sweep_coins = userWallet.sweepCoins.toString()
      }

      console.log('Balance retrieved successfully for user:', user.id)
      console.log('---------======================= VegasGetBalanceCallbackService ---- END =======================---------')

      return response

    } catch (error) {
      console.error('Error in VegasGetBalanceCallbackService:', error)
      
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
