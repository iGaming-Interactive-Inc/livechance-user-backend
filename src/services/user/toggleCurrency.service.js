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

    // First make all the primary wallet to false
    await WalletModel.update(
      { primary: false },
      {
        where: { ownerId: userId },
        transaction: sequelizeTransaction
      }
    )


    // Then set the selected wallet as primary
    // This is the walletId that the user wants to switch to
    const { walletId  } = this.args
    // Step 2: Set the selected wallet to primary = true
    const [updatedCount] = await WalletModel.update(
      { 
        primary: true 
      },
      {
        where: { ownerId: userId, currencyId: walletId },
        transaction: sequelizeTransaction
      }
    )
    if (updatedCount === 0) {
      return {
        message: 'No wallet found with given ID for this user'
      }
    }
    return {
      message: 'coin switched successfully'
    }
  }
}
