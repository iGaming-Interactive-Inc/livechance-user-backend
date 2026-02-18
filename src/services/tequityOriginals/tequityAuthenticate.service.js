import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import crypto from 'crypto'
import { getTequityMappedCurrency, getTequityUserNativeId } from '../../utils/tequity.utils'

/**
 * Tequity Originals Authenticate Service
 *
 * Handles /authenticate endpoint
 * Authenticates a player and starts a new session
 *
 * Request Body:
 * - operator: Operator ID (string, required)
 * - key: Session initialization key (string, required)
 * - wallet: Wallet name (string, optional)
 * - provider: Provider name (string, optional)
 * - game: Game name (string, optional)
 * - ip: Player's IP address (string, optional)
 * - channel: Player's device (string, optional) - desktop or mobile
 *
 * Response:
 * - nativeId: Wallet's player ID (unique across all operators)
 * - token: Authorization token for subsequent requests
 * - balance: Current player balance
 * - currency: Player currency (lowercase)
 * - brand: Operator's brand
 * - nickname: Player nickname (optional)
 * - gender: Player gender (m/f, optional)
 * - country: ISO 3166-1 Alpha-2 country code (optional)
 * - jurisdiction: Player jurisdiction (optional)
 * - sessionData: Extra session data (optional)
 * - campaignTypes: Available promo tools (optional)
 */

const schema = {
  type: 'object',
  properties: {
    operator: { type: 'string' },
    key: { type: 'string' },
    wallet: { type: 'string' },
    provider: { type: 'string' },
    game: { type: 'string' },
    ip: { type: 'string' },
    channel: { type: 'string', enum: ['desktop', 'mobile'] }
  },
  required: ['operator', 'key']
}

const constraints = ajv.compile(schema)

export default class TequityAuthenticateService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('----- TequityAuthenticateService START -----')
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const {
      operator,
      key,
      wallet,
      provider,
      game,
      ip,
      channel
    } = this.args

    try {
      // Validate operator matches configuration
      const configuredOperatorId = config.get('tequityOriginals.operatorId')
      if (operator !== configuredOperatorId) {
        console.error('Invalid operator ID:', operator)
        return this.addError('TequityServerUnauthorized', 'Invalid operator ID')
      }

      // Decode JWT token to get user information
      // The 'key' is a JWT token containing user session data
      let decodedToken
      try {
        decodedToken = jwt.verify(key, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        return this.addError('TequityInvalidSessionKey', 'Invalid or expired session key')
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

      const currency = userWallet.currency?.code?.toLowerCase() || 'sc'

      // Generate authorization token for subsequent requests
      // This token will be sent in Authorization: Bearer <token> header
      const authToken = crypto.randomBytes(16).toString('hex')

      // Store token in user session or cache (you may want to use Redis for this)
      // For now, we'll use JWT to encode user info with the token
      const sessionToken = jwt.sign(
        {
          id: user.id,
          authToken,
          provider: provider || null,
          game: game || null,
          ip: ip || null,
          channel: channel || null
        },
        config.get('jwt.loginTokenSecret'),
        { expiresIn: '4h' } // Session expires in 4 hours as per documentation
      )

      // Prepare session data with bet configuration
      const sessionData = {
        betConfig: {
          minBet: config.get('tequityOriginals.minBet'),
          maxBet: config.get('tequityOriginals.maxBet'),
          maxBonusBet: config.get('tequityOriginals.maxBet') * 10, // Default 10x for bonus bets
          maxExposure: config.get('tequityOriginals.maxExposure'),
          defaultBet: 1.0
        },
        // settings: {
          // lobbyUrl: config.get('userFrontendAppUrl'),
          // depositUrl: `${config.get('userFrontendAppUrl')}/deposit`,
          // historyUrl: `${config.get('userFrontendAppUrl')}/history`
        // }
        // Italy regulation fields (italy.sessionId, italy.ticketid) can be added when needed
        // currencyRate can be added to override default conversion rates
      }

      // Prepare response according to Tequity Originals documentation
      const response = {
        nativeId: getTequityUserNativeId(user.id, currency),
        token: sessionToken,
        balance: parseFloat(userWallet.amount || 0),
        currency: getTequityMappedCurrency(currency.toLowerCase()),
        brand: config.get('app.appName') || 'LiveChance Casino',
        nickname: user.user_name || user.email.split('@')[0],
        gender: (user.gender === 'm' || user.gender === 'f') ? user.gender : '',
        country: user.country_code?.toLowerCase() || '',
        jurisdiction: user.jurisdiction?.toLowerCase() || '',
        sessionData: sessionData,
        campaignTypes: ['freeBets', 'tournament', 'prizeDrop']
      }

      console.log('Authentication successful for user:', user.id)
      console.log('Current balance:', userWallet.amount)
      console.log('Generated token:', authToken)
      console.log('----- TequityAuthenticateService END -----')

      return response
    } catch (error) {
      console.error('Error in TequityAuthenticateService:', error)
      if (error.name === 'JsonWebTokenError') {
        return this.addError('TequityInvalidSessionKey', 'Invalid session key')
      } else if (error.name === 'TokenExpiredError') {
        return this.addError('TequitySessionExpired', 'Session key expired')
      } else {
        return this.addError('TequityUnknownError', 'Internal server error occurred')
      }
    }
  }
}
