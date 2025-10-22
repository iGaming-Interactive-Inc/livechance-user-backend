import { getCachedData } from '../../helpers/redis.helpers'
import { BONUS_TYPES, DEFAULT_GAME_ID, SOURCE_TYPES } from '../../libs/constants'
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
        Currency: CurrencyModel,
        UserBonus: UserBonusModel,
        Bonus: BonusModel,
        WalletSource: WalletSourceModel,
      },
      sequelizeTransaction
    } = this.context
    let welcomeBonus = null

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

    if (+user.signInCount === 1) {
      const userBonus = await UserBonusModel.findOne({
        where: { userId: this.context.auth.id, bonusType: BONUS_TYPES.REGISTRATION },
        include: [
          {
            model: BonusModel,
            required: false,
            as: 'bonus'
          }
        ],
        transaction: sequelizeTransaction
      })
      welcomeBonus = userBonus?.toJSON() || null
    }
    const isFirstPurchaseDone = await WalletSourceModel.findOne({
      where: { userId: this.context.auth.id, sourceType: SOURCE_TYPES.PURCHASE },
      transaction: sequelizeTransaction,
    })

    const serverSeedHash = {
      rouletteGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.ROULETTE))).digest('hex'),
      blackJackGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.BLACKJACK))).digest('hex'),
      diceGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.DICE))).digest('hex')
    }

    return {
      user: {
        ...user.toJSON(),
        isFirstPurchaseDone: !!isFirstPurchaseDone
      },
      serverSeedHash,
      ...(welcomeBonus ? { welcomeBonus } : {}),
    }
  }
}
