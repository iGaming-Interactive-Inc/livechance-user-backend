import { plus } from 'number-precision'
import { BONUS_STATUS, BONUS_TYPES, TRANSACTION_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show user bonus details
 * @export
 * @class GetUserBonusDetails
 * @extends {ServiceBase}
 */
export default class GetUserAllRewardsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        UserBonus: UserBonusModel,
        CasinoTransaction: CasinoTransactionModel,
        SportBettingTransaction: SportBettingTransactionModel,
        Transaction: TransactionModel
      },
      auth: {
        id: userId
      },
      sequelizeTransaction
    } = this.context

    try {
      const totalPendingRewards = (await UserBonusModel.sum('bonus_amount', {
        where: {
          userId,
          status: BONUS_STATUS.READY_TO_CLAIM
        },
        transaction: sequelizeTransaction
      })) || 0

      const totalCashback = (await UserBonusModel.sum('bonus_amount', {
        where: {
          userId,
          status: BONUS_STATUS.CLAIMED,
          bonusType: BONUS_TYPES.CASHBACK
        },
        transaction: sequelizeTransaction
      })) || 0

      const otherBonuses = (await UserBonusModel.sum('bonus_amount', {
        where: {
          userId,
          status: BONUS_STATUS.CLAIMED,
          bonusType: BONUS_TYPES.OTHER
        },
        transaction: sequelizeTransaction
      })) || 0

      const depositBonus = (await UserBonusModel.sum('bonus_amount', {
        where: {
          userId,
          status: BONUS_STATUS.CLAIMED,
          bonusType: BONUS_TYPES.DEPOSIT
        },
        transaction: sequelizeTransaction
      })) || 0

      const registrationBonus = (await UserBonusModel.sum('bonus_amount', {
        where: {
          userId,
          status: BONUS_STATUS.CLAIMED,
          bonusType: BONUS_TYPES.REGISTRATION
        },
        transaction: sequelizeTransaction
      })) || 0

      const totalRewarded = plus(registrationBonus, depositBonus, totalCashback, otherBonuses)

      const totalCasinoBet = await CasinoTransactionModel.sum('amount', {
        where: {
          transactionType: 'debit',
          actioneeId: userId
        }
      }) || 0

      const totalCustomBet = await TransactionModel.sum('amount', {
        where: {
          transactionType: TRANSACTION_TYPES.BET,
          actioneeId: userId

        }
      }) || 0

      const totalSportBookBet = await SportBettingTransactionModel.sum('amount', {
        where: {
          actionType: TRANSACTION_TYPES.BET,
          actioneeId: userId
        },
        transaction: sequelizeTransaction
      }) || 0

      const totalWagered = plus(totalCasinoBet, totalCustomBet, totalSportBookBet)

      const totalCasinoWin = await CasinoTransactionModel.sum('amount', {
        where: {
          transactionType: 'credit',
          actioneeId: userId
        }
      }) || 0

      const totalCustomWin = await TransactionModel.sum('amount', {
        where: {
          transactionType: TRANSACTION_TYPES.WIN,
          actioneeId: userId
        }
      }) || 0

      const totalSportBookWin = await SportBettingTransactionModel.sum('amount', {
        where: {
          actionType: TRANSACTION_TYPES.WIN,
          actioneeId: userId
        },
        transaction: sequelizeTransaction
      }) || 0

      const totalWins = plus(totalCasinoWin, totalCustomWin, totalSportBookWin)

      const totalCasinoBetCount = await CasinoTransactionModel.count({
        where: {
          transactionType: 'debit',
          actioneeId: userId
        }
      })

      const totalCustomBetCount = await TransactionModel.count({
        where: {
          transactionType: TRANSACTION_TYPES.BET,
          actioneeId: userId
        }
      })

      const totalSportsBetCount = await SportBettingTransactionModel.count({
        where: {
          actionType: TRANSACTION_TYPES.BET,
          actioneeId: userId
        }
      })

      const totalBets = plus(totalSportsBetCount, totalCustomBetCount, totalCasinoBetCount)

      return {
        depositBonus, registrationBonus, totalBets, totalRewarded, totalWagered, totalPendingRewards, totalWins, totalCashback, otherBonuses
      }
    } catch (error) {
      console.log(error)
      return this.addError('RecordNotFoundErrorType', 'Record Not Found')
    }
  }
}
