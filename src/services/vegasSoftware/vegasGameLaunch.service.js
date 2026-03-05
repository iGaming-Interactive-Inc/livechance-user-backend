import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import jwt from 'jsonwebtoken'
import geoip from 'geoip-lite'
import { Op } from 'sequelize'

const schema = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    gameCode: { type: 'string' },
    country: { type: ['string', 'null'] },
    lang: { type: ['string', 'null'] },
    device: { type: ['string', 'null'] },
    funMode: { type: ['boolean', 'null'] },
    jurisdiction: { type: ['string', 'null'] },
    affiliate: { type: ['string', 'null'] },
    betLimits: { type: ['string', 'null'] }
  }
}

const constraints = ajv.compile(schema)

export default class VegasGameLaunchService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasGameLaunchService ---- START =======================---------')

    const {
      dbModels: { User: UserModel, FavouriteGame: FavouriteGameModel, CasinoGame: CasinoGameModel, GameProvider: GameProviderModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    // Get IP address for geo-location
    const rawHeaders = this.context.req.rawHeaders
    const xForwardedFor = rawHeaders[rawHeaders.indexOf('X-Forwarded-For') + 1]
    const geo = geoip.lookup(xForwardedFor)

    // Check if game provider is available for this region
    const gameProvider = await GameProviderModel.findOne({
      where: {
        [Op.or]: [
          {
            country: {
              [Op.contains]: [geo?.country]
            }
          },
          {
            country: null
          }
        ]
      },
      attributes: ['id', 'name', 'country'],
      transaction: sequelizeTransaction
    })

    if (!gameProvider) {
      this.addError('VegasGameLaunchError', 'Game is not available for this region')
      return
    }

    const {
      currency,
      gameCode,
      country,
      lang,
      device,
      funMode,
      jurisdiction,
      betLimits
    } = this.args

    const responseObject = {}
    let token
    let playerProfile
    let player
    let isFavorite

    // Check if game is in user's favorites
    const casinoFavouriteGames = await FavouriteGameModel.findOne({
      where: { userId },
      include: [{
        model: CasinoGameModel,
        where: { gameCode },
        required: true,
        attributes: ['id']
      }],
      attributes: {
        exclude: ['createdAt', 'updatedAt', 'id', 'userId', 'gameId']
      }
    })

    if (casinoFavouriteGames) {
      isFavorite = true
      responseObject.gameId = casinoFavouriteGames.CasinoGame.id
      responseObject.isFavorite = isFavorite
    } else {
      isFavorite = false
      responseObject.isFavorite = isFavorite
    }

    // Handle real money mode vs demo mode
    if (funMode !== true) {
      const user = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!user) {
        return this.addError('UserNotFoundErrorType', 'User not found')
      }

      // Generate JWT token for session management
      token = await jwt.sign(
        {
          userId: user.id,
          gameCode,
          currency,
          timestamp: Date.now()
        },
        config.get('jwt.loginTokenSecret'),
        { expiresIn: '900s' } // 15 minutes expiry
      )

      playerProfile = {
        id: user.id,
        jurisdiction: jurisdiction || null,
        default_currency: currency,
        reg_country: geo?.country || 'US',
        bet_limits: betLimits || null
      }

      player = user.id
    } else {
      // Demo mode - no real user data needed
      token = null
      playerProfile = null
      player = null
    }

    // Prepare site information
    const site = {
      id: config.get('vegasSoftware.siteId'),
      lobby: config.get('userFrontendAppUrl'),
      deposit: `${config.get('userFrontendAppUrl')}/deposit`
    }

    // Construct game launch URL using explicit launch method
    const launchUrl = this.constructGameLaunchUrl({
      gameConfigId: gameCode,
      token,
      siteId: config.get('vegasSoftware.siteId'),
      platform: device || 'desktop',
      amountType: funMode ? 'demo' : (currency === 'gc' ? 'goldcoins' : 'sweepcoins'),
      language: lang || 'en',
      lobbyUrl: site.lobby,
      depositUrl: site.deposit
    })

    responseObject.launchUrl = launchUrl
    responseObject.token = token
    responseObject.player = player
    responseObject.site = site
    responseObject.gameCode = gameCode
    responseObject.currency = currency
    responseObject.funMode = funMode
    responseObject.platform = device || 'desktop'
    responseObject.language = lang || 'en'

    console.log('---------======================= VegasGameLaunchService ---- END =======================---------')
    return responseObject
  }

  /**
   * Constructs the explicit game launch URL for Vegas Software
   * @param {Object} params - Launch parameters
   * @returns {string} - Complete launch URL
   */
  constructGameLaunchUrl (params) {
    const {
      gameConfigId,
      token,
      siteId,
      platform,
      amountType,
      language,
      lobbyUrl,
      depositUrl
    } = params

    const baseUrl = config.get('vegasSoftware.gameLaunchBaseUrl')

    // Build query parameters
    const queryParams = new URLSearchParams({
      game_config_id: gameConfigId,
      site_id: siteId,
      platform: platform,
      amount_type: amountType,
      language: language,
      lobby_url: lobbyUrl,
      deposit_url: depositUrl
    })

    // Add token if available (for real money mode)
    if (token) {
      queryParams.append('token', token)
    }

    return `${baseUrl}?${queryParams.toString()}`
  }

  /**
   * Alternative method to get game launch URL via API call
   * This can be used if explicit URL construction is not preferred
   */
  async getGameLaunchUrlViaAPI (params) {
    try {
      const requestPayload = {
        jsonrpc: '2.0',
        id: 0,
        method: 'get_game_launch_url',
        params: {
          game_config_id: parseInt(params.gameConfigId),
          token: params.token,
          site_id: params.siteId,
          platform: params.platform,
          amount_type: params.amountType,
          language: params.language,
          deposit_url: params.depositUrl,
          lobby_url: params.lobbyUrl
        }
      }

      const response = await axios.post(
        `${config.get('vegasSoftware.baseHost')}/provider/get_game_launch_url`,
        requestPayload,
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 15000
        }
      )

      if (response.data.error) {
        throw new Error(`Vegas Software API Error: ${response.data.error.message}`)
      }

      return response.data.result.url
    } catch (error) {
      console.error('Error getting game launch URL via API:', error)
      // Fallback to explicit URL construction
      return this.constructGameLaunchUrl(params)
    }
  }
}
