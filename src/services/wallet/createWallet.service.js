
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    userId: { type: 'string' },
    userType: { type: 'string' }
  },
  required: ['userId', 'userType']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to create user wallet
 * @class CreateWalletService
 * @extends {ServiceBase}
 */
export default class CreateWalletService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      //   req: { headers: { language } },
      dbModels: { Wallet: WalletModel },
      sequelizeTransaction
    } = this.context

    const walletObj = {
      userId: this.args.userId,
      userType: this.args.userType
    }

    try {
      const wallet = await WalletModel.create(
        ...walletObj,
        { transaction: sequelizeTransaction }
      )
      return { wallet, keys: Object.keys(wallet) }
    } catch {
      return this.addError('SomethingWentWrongErrorType', 'Something went wrong')
    }
  }
}
