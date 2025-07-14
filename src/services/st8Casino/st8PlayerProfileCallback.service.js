import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    player: { type: 'string' },
    site: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class St8PlayerProfileCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== St8PlayerProfileCallbackService ---- START =======================---------')
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const response = {}

    const { player } = this.args

    const user = await UserModel.findOne({
      where: { id: player },
      include:
        [{
          model: WalletModel,
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          where: { primary: true },
          required: true,
          as: 'wallets',
          include: [
            {
              model: CurrencyModel,
              required: true,
              as: 'currency'
            }
          ]
        }]
    })

    if (!user || !user.active) {
      response.status = 'player_not_found'
      return response
    }

    response.status = 'ok'
    response.id = player
    response.jurisdiction = null
    response.default_currency = user.wallets[0].currency.code
    response.reg_country = 'IN'

    console.log('---------======================== St8PlayerProfileCallbackService ---- END =======================---------')
    return response
  }
}
