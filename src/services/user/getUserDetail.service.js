import { getCachedData } from '../../helpers/redis.helpers'
import { DEFAULT_GAME_ID } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { getServerSeedCacheKey } from '../../utils/user.utils'
import crypto from 'crypto'

/**
 * Provides service to show user details
 * @export
 * @class GetUserDetailService
 * @extends {ServiceBase}
 */
export default class GetUserDetailService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const user = await UserModel.findOne({
      where: {
        id: this.context.auth.id
      },
      include:
        [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [
            {
              model: CurrencyModel,
              required: false,
              as: 'currency'
            }
          ]
        }],
      transaction: sequelizeTransaction
    })

    const serverSeedHash = {
      rouletteGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.ROULETTE))).digest('hex'),
      blackJackGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.BLACKJACK))).digest('hex'),
      diceGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.DICE))).digest('hex')
    }

    return { user: user.toJSON(), serverSeedHash }
  }
}
