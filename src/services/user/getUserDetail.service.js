import crypto from 'crypto'
import { getCachedData, setData } from '../../helpers/redis.helpers'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'
import { BONUS_TYPES, DEFAULT_GAME_ID, SOURCE_TYPES, TRANSACTION_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { getServerSeedCacheKey } from '../../utils/user.utils'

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
        WalletSource: WalletSourceModel
      },
      sequelize
    } = this.context

    const userId = this.context.auth.id
    let welcomeBonus = null

    // Run independent queries in parallel for maximum performance
    const [user, isFirstPurchaseDone, serverSeedData] = await Promise.all([
      // Query 1: User with wallets
      UserModel.findOne({
        where: { id: userId },
        include: [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            required: false,
            as: 'currency'
          }]
        }]
      }),
      // Query 2: First purchase check
      WalletSourceModel.findOne({
        where: { userId, sourceType: SOURCE_TYPES.DEPOSIT },
        attributes: ['id']
      }),
      // Query 3: Server seed hashes - all 3 in parallel
      Promise.all([
        getCachedData(getServerSeedCacheKey(userId, DEFAULT_GAME_ID.ROULETTE)),
        getCachedData(getServerSeedCacheKey(userId, DEFAULT_GAME_ID.BLACKJACK)),
        getCachedData(getServerSeedCacheKey(userId, DEFAULT_GAME_ID.DICE))
      ])
    ])

    // Build server seed hash from cached data
    const serverSeedHash = {
      rouletteGameServerSeedHash: serverSeedData[0] ? crypto.createHash('sha256').update(serverSeedData[0]).digest('hex') : null,
      blackJackGameServerSeedHash: serverSeedData[1] ? crypto.createHash('sha256').update(serverSeedData[1]).digest('hex') : null,
      diceGameServerSeedHash: serverSeedData[2] ? crypto.createHash('sha256').update(serverSeedData[2]).digest('hex') : null
    }

    // Welcome bonus check - only on first sign-in
    if (+user.signInCount === 1) {
      const userBonus = await UserBonusModel.findOne({
        where: { userId, bonusType: BONUS_TYPES.REGISTRATION },
        include: [{
          model: BonusModel,
          required: false,
          as: 'bonus'
        }]
      })
      welcomeBonus = userBonus?.toJSON() || null
    }

    // Sync SC wallet sources - only for SC wallets
    for (const wallet of user.wallets) {
      if (wallet.currency?.code === 'SC') {
        await syncWalletSourceToScCoin({
          wallet,
          WalletSourceModel
        })
        await wallet.reload()
      }
    }

    // Use cached bet totals - cache for 60 seconds to avoid heavy SUM queries on every request
    const betCacheKey = `user:${userId}:totalBets`
    let totalBets = null
    const cachedBets = await getCachedData(betCacheKey)

    if (cachedBets) {
      try {
        totalBets = JSON.parse(cachedBets)
      } catch (e) {
        totalBets = null
      }
    }

    if (!totalBets) {
      // Calculate total GC and SC bets - run both in parallel
      const [gcBetResult, scBetResult] = await Promise.all([
        sequelize.query(
          `SELECT COALESCE(SUM(total_amount), 0) as total
           FROM (
             SELECT SUM(t.amount) as total_amount
             FROM transactions t
             INNER JOIN wallets w ON t.source_wallet_id = w.id
             INNER JOIN currencies c ON w.currency_id = c.id
             WHERE t.actionee_id = :userId
               AND t.transaction_type IN (:transactionTypes)
               AND c.code = 'GC'
             UNION ALL
             SELECT SUM(ct.amount) as total_amount
             FROM casino_transactions ct
             INNER JOIN currencies c ON ct.currency_id = c.id
             WHERE ct.actionee_id = :userId
               AND ct.transaction_type IN (:transactionTypes)
               AND c.code = 'GC'
           ) combined`,
          {
            replacements: {
              userId,
              transactionTypes: [TRANSACTION_TYPES.BET, TRANSACTION_TYPES.INSURANCE_BET, TRANSACTION_TYPES.USER_BET_ON_HOST_BOARD, TRANSACTION_TYPES.DEBIT]
            },
            type: sequelize.QueryTypes.SELECT
          }
        ),
        sequelize.query(
          `SELECT COALESCE(SUM(total_amount), 0) as total
           FROM (
             SELECT SUM(t.amount) as total_amount
             FROM transactions t
             INNER JOIN wallets w ON t.source_wallet_id = w.id
             INNER JOIN currencies c ON w.currency_id = c.id
             WHERE t.actionee_id = :userId
               AND t.transaction_type IN (:transactionTypes)
               AND c.code = 'SC'
             UNION ALL
             SELECT SUM(ct.amount) as total_amount
             FROM casino_transactions ct
             INNER JOIN currencies c ON ct.currency_id = c.id
             WHERE ct.actionee_id = :userId
               AND ct.transaction_type IN (:transactionTypes)
               AND c.code = 'SC'
           ) combined`,
          {
            replacements: {
              userId,
              transactionTypes: [TRANSACTION_TYPES.BET, TRANSACTION_TYPES.INSURANCE_BET, TRANSACTION_TYPES.USER_BET_ON_HOST_BOARD, TRANSACTION_TYPES.DEBIT]
            },
            type: sequelize.QueryTypes.SELECT
          }
        )
      ])

      totalBets = {
        totalGCBets: (parseFloat(gcBetResult[0]?.total || 0)).toFixed(2),
        totalSCBets: (parseFloat(scBetResult[0]?.total || 0)).toFixed(2)
      }

      // Cache bet totals for 60 seconds
      await setData(betCacheKey, JSON.stringify(totalBets), 60)
    }

    return {
      user: {
        ...user.toJSON(),
        isPurchasePackageDone: !!isFirstPurchaseDone,
        totalBets
      },
      serverSeedHash,
      ...(welcomeBonus ? { welcomeBonus } : {})
    }
  }
}
