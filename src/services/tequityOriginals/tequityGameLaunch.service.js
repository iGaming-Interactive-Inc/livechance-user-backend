import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import jwt from 'jsonwebtoken'
import geoip from 'geoip-lite'
import { Op } from 'sequelize'
import { getTequityGameThemeBasedOnCurrency, getTequityMappedCurrency } from '../../utils/tequity.utils'

/**
 * Tequity Originals Game Launch Service
 *
 * Handles game launch URL generation for Tequity Originals games.
 * Similar to Vegas game launch but adapted for Tequity's API specifications.
 *
 * Flow:
 * 1. Frontend requests launch URL with gameCode and currency
 * 2. This service generates a session key (JWT)
 * 3. Constructs Tequity launch URL using /launch/{fun|real} endpoint
 * 4. Returns launch URL + metadata to frontend
 * 5. Frontend embeds URL in iframe
 */

const schema = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    gameCode: { type: 'string' },
    country: { type: ['string', 'null'] },
    lang: { type: ['string', 'null'] },
    device: { type: ['string', 'null'] },
    funMode: { type: ['boolean', 'null'] },
    jurisdiction: { type: ['string', 'null'] }
  },
  required: ['gameCode']
}

const constraints = ajv.compile(schema)

export default class TequityGameLaunchService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== TequityGameLaunchService ---- START =======================---------')

    const {
      dbModels: {
        User: UserModel,
        FavouriteGame: FavouriteGameModel,
        CasinoGame: CasinoGameModel,
        GameProvider: GameProviderModel
      },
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
      return this.addError('TequityGameLaunchError', 'Game is not available for this region')
    }

    const {
      currency,
      gameCode,
      country,
      lang,
      device,
      funMode,
      jurisdiction
    } = this.args

    const responseObject = {}
    let sessionKey
    let isFavorite = false

    // Check if game exists and is from Tequity (provider name = 'tequity')
    const casinoGame = await CasinoGameModel.findOne({
      where: {
        gameCode
      },
      include: [{
        model: GameProviderModel,
        as: 'provider',
        where: {
          name: 'tequity'
        },
        required: true
      }],
      transaction: sequelizeTransaction
    })

    if (!casinoGame) {
      return this.addError('TequityGameNotFound', 'Game not found or not a Tequity game')
    }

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

    let tequityMappedCurrency = getTequityMappedCurrency(currency.toLowerCase())

    // Handle real money mode vs demo mode
    if (funMode !== true) {
      const user = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!user) {
        return this.addError('UserNotFoundErrorType', 'User not found')
      }

      // Generate session key (JWT token) for Tequity authentication
      // This will be used in the /authenticate endpoint
      sessionKey = await jwt.sign(
        {
          id: user.id,
          gameCode,
          currency: tequityMappedCurrency,
          systemCurrency: currency || 'sc',
          timestamp: Date.now()
        },
        config.get('jwt.loginTokenSecret'),
        { expiresIn: '4h' } // Tequity sessions expire in 4 hours
      )

      responseObject.player = {
        id: user.id,
        jurisdiction: jurisdiction || null,
        currency: tequityMappedCurrency,
        systemCurrency: currency || 'sc',
        country: geo?.country || 'US'
      }
    } else {
      // Demo mode
      sessionKey = 'demo_session_key'
      responseObject.player = null
    }

    // Construct game launch URL using Tequity's /launch endpoint
    const launchMode = funMode ? 'fun' : 'real'
    const launchUrl = this.constructTequityLaunchUrl({
      mode: launchMode,
      wallet: config.get('tequityOriginals.walletId'),
      operator: config.get('tequityOriginals.operatorId'),
      game: gameCode,
      key: sessionKey,
      currency: tequityMappedCurrency,
      language: lang || 'en',
      depositUrl: `${config.get('userFrontendAppUrl')}/deposit`,
      refreshUrl: config.get('userFrontendAppUrl'),
      lobbyUrl: config.get('userFrontendAppUrl'),
      exitTarget: 'parent'
    })

    responseObject.launchUrl = launchUrl
    responseObject.sessionKey = sessionKey
    responseObject.gameCode = gameCode
    responseObject.currency = tequityMappedCurrency
    responseObject.funMode = funMode || false
    responseObject.platform = device || 'desktop'
    responseObject.language = lang || 'en'
    responseObject.gameName = casinoGame.gameName
    responseObject.gameTitle = casinoGame.title
    responseObject.systemCurrency = currency || 'sc'

    console.log('Tequity game launch URL generated:', launchUrl)
    console.log('---------======================= TequityGameLaunchService ---- END =======================---------')
    return responseObject
  }

  /**
   * Constructs the Tequity Originals game launch URL
   *
   * Path: /launch/{fun|real} or /wallet/${wallet}/launch/{fun|real}
   *
   * @param {Object} params - Launch parameters
   * @returns {string} - Complete launch URL
   */
  constructTequityLaunchUrl (params) {
    const {
      mode, // 'fun' or 'real'
      wallet,
      operator,
      game,
      key,
      currency,
      language,
      depositUrl,
      refreshUrl,
      lobbyUrl,
      exitTarget
    } = params

    const baseUrl = config.get('tequityOriginals.gameLaunchBaseUrl')

    // Tequity uses query parameters for launch
    const queryParams = new URLSearchParams({
      wallet: wallet,
      operator: operator,
      game: game,
      key: key,
      currency: currency.toLowerCase(),
      language: language,
      depositUrl: depositUrl,
      refreshUrl: refreshUrl,
      lobbyUrl: lobbyUrl,
      exitTarget: exitTarget,
      theme: getTequityGameThemeBasedOnCurrency(currency)
    })

    // Path: /launch/{fun|real}
    return `${baseUrl}/launch/${mode}?${queryParams.toString()}`
  }
}
