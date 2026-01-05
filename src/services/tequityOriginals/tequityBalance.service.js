import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { getTequityUserNativeId } from '../../utils/tequity.utils'

/**
 * Tequity Originals Balance Service
 *
 * Handles /balance endpoint
 * Fetches player's current balance in player's currency
 *
 * Request Body:
 * - nativeId: Wallet's player ID (string, required)
 * - playerId: Adapter's player ID (string, optional)
 * - game: Name of the game (string, required)
 * - provider: Provider's name (string, required)
 *
 * Response:
 * - balance: Current player balance in player's currency
 *
 * Headers:
 * - Authorization: Bearer <token>
 * - X-Server-Authorization: HMAC-SHA256 signature
 */

const schema = {
  type: 'object',
  properties: {
    nativeId: { type: 'string' },
    playerId: { type: 'string' },
    game: { type: 'string' },
    provider: { type: 'string' }
  },
  required: ['nativeId', 'game', 'provider']
}

const constraints = ajv.compile(schema)

export default class TequityBalanceService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('----- TequityBalanceService START -----')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction,
      authToken
    } = this.context

    const {
      nativeId,
      playerId,
      game,
      provider
    } = this.args

    try {
      // Validate authorization token from context
      if (!authToken) {
        console.error('Missing authorization token')
        return this.addError('TequityPlayerUnauthorized', 'Missing authorization token')
      }

      // Decode and verify JWT token
      let decodedToken
      try {
        decodedToken = jwt.verify(authToken, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        return this.addError('TequitySessionExpired', 'Invalid or expired session')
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
          where: { primary: true },
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            as: 'currency'
          }]
        }],
        transaction: sequelizeTransaction
      })

      if (!user) {
        console.error('User not found or inactive:', userId)
        return this.addError('TequityPlayerNotFound', 'User not found or inactive')
      }

      const userWallet = user.wallets?.[0]

      if (!userWallet) {
        console.error('User wallet not found for user:', userId)
        return this.addError('TequityPlayerNotFound', 'User wallet not found')
      }

      const currency = userWallet.currency?.code || 'SC'
      // Validate nativeId matches the user from token
      if (nativeId !== getTequityUserNativeId(userId, currency)) {
        console.error('Native ID mismatch:', nativeId, 'vs', userId)
        return this.addError('TequityPlayerUnauthorized', 'Native ID mismatch')
      }

      // Prepare response
      const response = {
        balance: parseFloat(userWallet.amount || 0)
      }

      console.log('Balance retrieved for user:', user.id)
      console.log('Current balance:', userWallet.amount)
      console.log('Game:', game)
      console.log('Provider:', provider)
      console.log('----- TequityBalanceService END -----')

      return response
    } catch (error) {
      console.error('Error in TequityBalanceService:', error)

      if (error.name === 'JsonWebTokenError') {
        return this.addError('TequitySessionExpired', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        return this.addError('TequitySessionExpired', 'Session token expired')
      } else {
        return this.addError('TequityUnknownError', 'Internal server error occurred')
      }
    }
  }
}
