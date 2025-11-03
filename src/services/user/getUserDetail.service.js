import { getCachedData } from '../../helpers/redis.helpers'
import { BONUS_TYPES, DEFAULT_GAME_ID, SOURCE_TYPES, TRANSACTION_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { getServerSeedCacheKey } from '../../utils/user.utils'
import crypto from 'crypto'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'
import { Op } from 'sequelize'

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
        Transaction: TransactionModel,
      },
      sequelizeTransaction,
      sequelize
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
      where: { userId: this.context.auth.id, sourceType: SOURCE_TYPES.DEPOSIT },
      transaction: sequelizeTransaction,
    })

    // CRITICAL FIX: Sync wallet.scCoin fields with wallet_sources before returning
    // This ensures WSC, PSC, BSC values are always accurate and up-to-date
    for (const wallet of user.wallets) {
      if (wallet.currency?.code === 'SC') {
        await syncWalletSourceToScCoin({
          wallet,
          WalletSourceModel,
          transaction: sequelizeTransaction
        })
        // Reload wallet to get updated scCoin values
        await wallet.reload({ transaction: sequelizeTransaction })
      }
    }

    // Calculate total GC and SC bets placed by the user using raw SQL queries
    // This is much more efficient than fetching all records and summing in JavaScript
    const [gcBetResult, scBetResult] = await Promise.all([
      // Get total GC bets
      sequelize.query(
        `SELECT COALESCE(SUM(t.amount), 0) as total
         FROM transactions t
         INNER JOIN wallets w ON t.source_wallet_id = w.id
         INNER JOIN currencies c ON w.currency_id = c.id
         WHERE t.actionee_id = :userId
           AND t.transaction_type IN (:transactionTypes)
           AND c.code = 'GC'`,
        {
          replacements: {
            userId: this.context.auth.id,
            transactionTypes: [TRANSACTION_TYPES.BET, TRANSACTION_TYPES.INSURANCE_BET, TRANSACTION_TYPES.USER_BET_ON_HOST_BOARD]
          },
          type: sequelize.QueryTypes.SELECT,
          transaction: sequelizeTransaction
        }
      ),
      // Get total SC bets
      sequelize.query(
        `SELECT COALESCE(SUM(t.amount), 0) as total
         FROM transactions t
         INNER JOIN wallets w ON t.source_wallet_id = w.id
         INNER JOIN currencies c ON w.currency_id = c.id
         WHERE t.actionee_id = :userId
           AND t.transaction_type IN (:transactionTypes)
           AND c.code = 'SC'`,
        {
          replacements: {
            userId: this.context.auth.id,
            transactionTypes: [TRANSACTION_TYPES.BET, TRANSACTION_TYPES.INSURANCE_BET, TRANSACTION_TYPES.USER_BET_ON_HOST_BOARD]
          },
          type: sequelize.QueryTypes.SELECT,
          transaction: sequelizeTransaction
        }
      )
    ])

    const totalGCBets = parseFloat(gcBetResult[0]?.total || 0)
    const totalSCBets = parseFloat(scBetResult[0]?.total || 0)

    const serverSeedHash = {
      rouletteGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.ROULETTE))).digest('hex'),
      blackJackGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.BLACKJACK))).digest('hex'),
      diceGameServerSeedHash: crypto.createHash('sha256').update(await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.DICE))).digest('hex')
    }

    return {
      user: {
        ...user.toJSON(),
        isPurchasePackageDone: !!isFirstPurchaseDone,
        totalBets: {
          totalGCBets: (totalGCBets || 0).toFixed(2),
          totalSCBets: (totalSCBets || 0).toFixed(2)
        },
      },
      serverSeedHash,
      ...(welcomeBonus ? { welcomeBonus } : {}),
    }
  }
}
