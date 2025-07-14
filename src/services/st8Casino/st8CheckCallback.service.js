import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import jwt from 'jsonwebtoken'

const schema = {
  type: 'object',
  properties: {
    token: { type: 'string' },
    gameCode: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class St8CheckCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log(
      '---------======================== St8CheckCallbackService ---- START =======================---------'
    )
    const {
      dbModels: { User: UserModel },
      sequelizeTransaction
    } = this.context

    const { token, gameCode } = this.args

    let jwtDecoded = {}
    jwtDecoded = jwt.verify(token, config.get('jwt.loginTokenSecret'))

    let responseObject = {}

    const user = await UserModel.findOne({
      where: {
        id: jwtDecoded.userId
      },
      transaction: sequelizeTransaction
    })

    const walletToken = await jwt.sign(
      { userId: user.id, gameCode, currency: jwtDecoded.currency, token },
      config.get('jwt.loginTokenSecret'),
      { expiresIn: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30 * 2 }
    )

    responseObject = {
      status: 'ok',
      token: walletToken,
      currency: jwtDecoded.currency,
      game_code: gameCode,
      country: null,
      player: user.id,
      lang: 'eng',
      site: {
        id: config.get('st8casino.st8Site'),
        lobby: config.get('userFrontendAppUrl')
      }
    }
    console.log('------===responseObject===------', responseObject)

    console.log('---------======================= St8CheckCallbackService ---- END =======================---------')
    return responseObject
  }
}
