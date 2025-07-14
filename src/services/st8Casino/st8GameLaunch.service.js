import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import jwt from 'jsonwebtoken'
import { st8GenerateSign } from '../../utils/st8ECDSASignature.utils'
import geoip from 'geoip-lite'
import { Op } from 'sequelize'
// import { RegionNotFoundErrorType } from '../../libs/errorTypes'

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

export default class St8GameLaunchService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== St8GameLaunchService ---- START =======================---------')

    const {
      dbModels: { User: UserModel, FavouriteGame: FavouriteGameModel, CasinoGame: CasinoGameModel, GameProvider: GameProviderModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    // const ip = this.context.req.ip
    const rawHeaders = this.context.req.rawHeaders
    const xForwardedFor = rawHeaders[rawHeaders.indexOf('X-Forwarded-For') + 1]

    const geo = geoip.lookup(xForwardedFor)

    const gameProvider = await GameProviderModel.findOne({
      where: {
        [Op.or]: [
          {
            country: {
              [Op.contains]: [geo.country]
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
      return this.addError('RegionNotFoundErrorType', 'Game is not available for this region')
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
    let requestData = {}
    let token
    let playerProfile
    let player
    let isFavorite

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

    if (funMode !== true) {
      const user = await UserModel.findOne({
        where: {
          id: userId
        },
        transaction: sequelizeTransaction
      })

      token = await jwt.sign(
        { userId: user.id, gameCode, currency },
        config.get('jwt.loginTokenSecret'),
        { expiresIn: '900s' }
      )

      playerProfile = {}

      playerProfile.id = user.id
      playerProfile.jurisdiction = jurisdiction || null
      playerProfile.default_currency = currency
      playerProfile.reg_country = 'US'
      playerProfile.bet_limits = betLimits || null

      player = user.id
    }
    const site = {
      id: config.get('st8casino.st8Site'),
      lobby: config.get('userFrontendAppUrl')
    }

    requestData = {
      game_code: gameCode,
      currency,
      site,
      token,
      player,
      country,
      lang,
      device,
      fun_mode: funMode,
      player_profile: playerProfile
    }

    const data = JSON.stringify(requestData)
    const encodedData = st8GenerateSign(data)

    const launchGameResponse = await axios.post(
      `${config.get('st8casino.baseHost')}/api/operator/v1/launch`,
      requestData,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-st8-sign': encodedData
        }
      }
    )
    responseObject.launchData = launchGameResponse.data
    console.log('---------======================= St8GameLaunchService ---- END =======================---------')
    return responseObject
  }
}
