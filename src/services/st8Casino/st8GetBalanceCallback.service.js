import config from '../../configs/app.config'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import jwt from 'jsonwebtoken'

const schema = {
  type: 'object',
  properties: {
    player: { type: 'string' },
    currency: { type: 'string' },
    token: { type: 'string' }
  },
  required: ['player', 'currency']
}

const constraints = ajv.compile(schema)

export default class St8GetBalanceCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== St8GetBalanceCallbackService ---- START =======================---------')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const responseObject = {}

    const { player, currency, token } = this.args

    if (token) {
      let jwtDecoded = {}
      jwtDecoded = jwt.verify(token, config.get('jwt.loginTokenSecret'))
      const jwtDecodeLength = Object.keys(jwtDecoded).length

      if (jwtDecodeLength <= 0) {
        responseObject.status = 'session_expired'
        return responseObject
      }
    }

    const userDetail = await UserModel.findOne({
      where: { id: player },
      include: [
        {
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [
            {
              model: CurrencyModel,
              required: true,
              where: { code: currency },
              as: 'currency'
            }
          ]
        }
      ],
      transaction: sequelizeTransaction
    })

    if (!userDetail || !userDetail.active) {
      responseObject.status = 'player_not_found'
      return responseObject
    }

    const userWallet = userDetail.wallets?.length ? userDetail.wallets[0] : null

    responseObject.status = 'ok'
    responseObject.balance = String(userWallet.amount)
    responseObject.currency = currency

    console.log('---------======================= St8GetBalanceCallbackService ---- END =======================---------')

    return responseObject
  }
}
