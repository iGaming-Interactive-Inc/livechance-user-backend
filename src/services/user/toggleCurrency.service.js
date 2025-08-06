import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    walletId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service for the visited user email or promo code gather
 * @export
 * @class CreateVisitedUserDetailsService
 * @extends {ServiceBase}
 */
export default class ToggleCurrencyService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { Wallet: WalletModel, User: UserModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { walletId  } = this.args

    await WalletModel.update(
      {
        primary: true
      },
        {
           where: { ownerId: userId, id: walletId },
           transaction: sequelizeTransaction
      }
    )

    return {
      message: 'coin switched successfully'
    }
  }
}
