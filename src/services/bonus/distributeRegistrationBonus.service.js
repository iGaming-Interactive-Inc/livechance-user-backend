import { plus, times } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'

import {
  BONUS_STATUS,
  BONUS_TYPES,
  PAYMENT_METHODS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  WAGERING_STATUS,
  REGISTRATION_BONUS_STATUS
} from '../../libs/constants'

/**
 * Provides the service to add registration bonus amount
 * @export
 * @class DistributeRegistrationBonus
 * @extends {ServiceBase}
 */
export default class DistributeRegistrationBonusService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Bonus: BonusModel,
        Wallet: WalletModel,
        UserBonus: UserBonusModel,
        Currency: CurrencyModel,
        PaymentTransaction: PaymentTransactionModel
      },
      sequelizeTransaction
    } = this.context

    const { userId } = this.args

    try {
      const userWallets = await WalletModel.findAll({
        where: { ownerId: userId },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        include: [
          {
            attributes: ['code'],
            model: CurrencyModel,
            as: 'currency'
          }
        ],
        transaction: sequelizeTransaction
      })

      const newUserBonus = await BonusModel.findOne({
        where: { active: REGISTRATION_BONUS_STATUS.TRUE, bonusType: BONUS_TYPES.REGISTRATION },
        transaction: sequelizeTransaction
      })

      if (!newUserBonus) { return this.addError('BonusNotExistsErrorType', 'Bonus Not Found') }

      const bonusAmount = +newUserBonus.joiningBonusAmount
      const bonusChips = +newUserBonus.joiningBonusChips

      if (bonusAmount <= 0 && bonusChips <= 0) {
        return this.addError('InvalidBonusAmountErrorType', 'Invalid Bonus Amount')
      }

      if (userWallets.length === 0) {
        return this.addError('WalletNotExistsErrorType', 'Wallet Not Found')
      }

      // Find SC and GC wallets
      const scWallet = userWallets.find(wallet => wallet.currency.code === 'SC')
      const gcWallet = userWallets.find(wallet => wallet.currency.code === 'GC')

      let scTransaction, gcTransaction

      // Process SC wallet if exists
      if (scWallet) {
        await scWallet.reload({
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          transaction: sequelizeTransaction
        })

        await scWallet.update({
          nonCashAmount: plus(+scWallet.nonCashAmount, bonusAmount),
          amount: plus(+scWallet.amount, bonusAmount),
          bonusBalance: plus(+scWallet.bonusBalance, bonusAmount)
        }, {
          transaction: sequelizeTransaction
        })

        const scTransactionObj = {
          actioneeType: USER_TYPES.USER,
          actioneeId: +userId,
          amount: bonusAmount,
          status: TRANSACTION_STATUS.SUCCESS,
          transactionType: TRANSACTION_TYPES.BONUS_DEPOSIT,
          targetWalletId: scWallet.walletId,
          currencyId: scWallet.currencyId,
          paymentMethod: PAYMENT_METHODS.BONUS
        }

        scTransaction = await PaymentTransactionModel.create(scTransactionObj, {
          transaction: sequelizeTransaction
        })
      }

      // Process GC wallet if exists
      if (gcWallet) {
        await gcWallet.reload({
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          transaction: sequelizeTransaction
        })

        await gcWallet.update({
          nonCashAmount: plus(+gcWallet.nonCashAmount, bonusChips),
          amount: plus(+gcWallet.amount, bonusChips),
          bonusBalance: plus(+gcWallet.bonusBalance, bonusChips)
        }, {
          transaction: sequelizeTransaction
        })

        const gcTransactionObj = {
          actioneeType: USER_TYPES.USER,
          actioneeId: userId,
          amount: bonusChips,
          status: TRANSACTION_STATUS.SUCCESS,
          transactionType: TRANSACTION_TYPES.BONUS_DEPOSIT,
          targetWalletId: gcWallet.walletId,
          currencyId: gcWallet.currencyId,
          paymentMethod: PAYMENT_METHODS.BONUS
        }

        gcTransaction = await PaymentTransactionModel.create(gcTransactionObj, {
          transaction: sequelizeTransaction
        })
      }

      // Use SC transaction for UserBonus if available, otherwise GC transaction
      const bonusTransaction = scTransaction || gcTransaction

      await UserBonusModel.create({
        status: BONUS_STATUS.ACTIVE,
        wageringStatus: WAGERING_STATUS.ACTIVE,
        amountToWager: times(bonusAmount, +newUserBonus.wageringMultiplier),
        expiresAt: new Date(new Date().getTime() + (newUserBonus.daysToClear * 24 * 60 * 60 * 1000)),
        bonusAmount,
        userId,
        bonusId: newUserBonus.id,
        bonusType: BONUS_TYPES.REGISTRATION,
        transactionId: bonusTransaction.transactionId
      },
      {
        transaction: sequelizeTransaction
      })
    } catch (error) {
      return this.addError('DistributeRegistrationBonusServiceError', error)
    }
  }
}
