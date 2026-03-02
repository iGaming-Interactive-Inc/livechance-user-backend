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
      // Run all independent queries in parallel instead of 12 sequential queries
      const [
        totalPendingRewards,
        totalCashback,
        otherBonuses,
        depositBonus,
        registrationBonus,
        totalCasinoBet,
        totalCustomBet,
        totalSportBookBet,
        totalCasinoWin,
        totalCustomWin,
        totalSportBookWin,
        totalCasinoBetCount,
        totalCustomBetCount,
        totalSportsBetCount
      ] = await Promise.all([
        UserBonusModel.sum('bonus_amount', {
          where: { userId, status: BONUS_STATUS.READY_TO_CLAIM },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        UserBonusModel.sum('bonus_amount', {
          where: { userId, status: BONUS_STATUS.CLAIMED, bonusType: BONUS_TYPES.CASHBACK },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        UserBonusModel.sum('bonus_amount', {
          where: { userId, status: BONUS_STATUS.CLAIMED, bonusType: BONUS_TYPES.OTHER },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        UserBonusModel.sum('bonus_amount', {
          where: { userId, status: BONUS_STATUS.CLAIMED, bonusType: BONUS_TYPES.DEPOSIT },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        UserBonusModel.sum('bonus_amount', {
          where: { userId, status: BONUS_STATUS.CLAIMED, bonusType: BONUS_TYPES.REGISTRATION },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        CasinoTransactionModel.sum('amount', {
          where: { transactionType: 'debit', actioneeId: userId }
        }).then(v => v || 0),

        TransactionModel.sum('amount', {
          where: { transactionType: TRANSACTION_TYPES.BET, actioneeId: userId }
        }).then(v => v || 0),

        SportBettingTransactionModel.sum('amount', {
          where: { actionType: TRANSACTION_TYPES.BET, actioneeId: userId },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        CasinoTransactionModel.sum('amount', {
          where: { transactionType: 'credit', actioneeId: userId }
        }).then(v => v || 0),

        TransactionModel.sum('amount', {
          where: { transactionType: TRANSACTION_TYPES.WIN, actioneeId: userId }
        }).then(v => v || 0),

        SportBettingTransactionModel.sum('amount', {
          where: { actionType: TRANSACTION_TYPES.WIN, actioneeId: userId },
          transaction: sequelizeTransaction
        }).then(v => v || 0),

        CasinoTransactionModel.count({
          where: { transactionType: 'debit', actioneeId: userId }
        }),

        TransactionModel.count({
          where: { transactionType: TRANSACTION_TYPES.BET, actioneeId: userId }
        }),

        SportBettingTransactionModel.count({
          where: { actionType: TRANSACTION_TYPES.BET, actioneeId: userId }
        })
      ])

      const totalRewarded = plus(registrationBonus, depositBonus, totalCashback, otherBonuses)
      const totalWagered = plus(totalCasinoBet, totalCustomBet, totalSportBookBet)
      const totalWins = plus(totalCasinoWin, totalCustomWin, totalSportBookWin)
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
