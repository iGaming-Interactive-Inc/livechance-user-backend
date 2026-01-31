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
  REGISTRATION_BONUS_STATUS,
  SOURCE_TYPES,
  TURNAROUND_MULTIPLIERS,
  WALLET_SOURCE_STATUS
} from '../../libs/constants'

import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

/**
 * Provides the service to add registration bonus amount
 * Updated to use WalletSource for proper redemption tracking
 * @export
 * @class DistributeRegistrationBonusService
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
        PaymentTransaction: PaymentTransactionModel,
        WalletSource: WalletSourceModel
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

      const bonusAmount = +newUserBonus.joiningBonusAmount || 3
      const bonusChips = +newUserBonus.joiningBonusChips || 10000

      if (bonusAmount <= 0 && bonusChips <= 0) {
        return this.addError('InvalidBonusAmountErrorType', 'Invalid Bonus Amount')
      }

      if (userWallets.length === 0) {
        return this.addError('WalletNotExistsErrorType', 'Wallet Not Found')
      }

      // Find SC and GC wallets
      const scWallet = userWallets.find(wallet => wallet.currency.code === 'SC')
      const gcWallet = userWallets.find(wallet => wallet.currency.code === 'GC')

      let scTransaction, gcTransaction, walletSource

      // Process SC wallet if exists
      if (scWallet && bonusAmount > 0) {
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
          paymentMethod: PAYMENT_METHODS.BONUS,
          isSuccess: true,
          moreDetails: {
            bonusType: BONUS_TYPES.REGISTRATION,
            sourceType: SOURCE_TYPES.WELCOME
          }
        }

        scTransaction = await PaymentTransactionModel.create(scTransactionObj, {
          transaction: sequelizeTransaction
        })

        // Create WalletSource with 3x turnaround for welcome bonus
        // Expiration is optional - only set if daysToClear is provided
        let expiresAt = null
        if (newUserBonus.daysToClear && newUserBonus.daysToClear > 0) {
          expiresAt = new Date()
          expiresAt.setDate(expiresAt.getDate() + newUserBonus.daysToClear)
        }

        walletSource = await WalletSourceModel.create({
          userId,
          walletId: scWallet.id,
          sourceType: SOURCE_TYPES.WELCOME,
          initialAmount: bonusAmount,
          currentBalance: bonusAmount, // Initialize currentBalance with initial amount
          turnaroundMultiplier: +newUserBonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.WELCOME,
          requiredPlaythrough: times(bonusAmount, +newUserBonus?.wageringMultiplier),
          completedPlaythrough: 0,
          redeemableAmount: 0,
          status: WALLET_SOURCE_STATUS.ACTIVE,
          bonusId: newUserBonus.id,
          transactionId: scTransaction.transactionId,
          expiresAt
        }, {
          transaction: sequelizeTransaction
        })
      }

      // Process GC wallet if exists
      if (gcWallet && bonusChips > 0) {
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
          paymentMethod: PAYMENT_METHODS.BONUS,
          isSuccess: true,
          moreDetails: {
            bonusType: BONUS_TYPES.REGISTRATION
          }
        }

        gcTransaction = await PaymentTransactionModel.create(gcTransactionObj, {
          transaction: sequelizeTransaction
        })
      }

      // Sync wallet.scCoin fields with wallet_sources if SC wallet was updated
      if (scWallet && bonusAmount > 0) {
        await syncWalletSourceToScCoin({
          wallet: scWallet,
          WalletSourceModel,
          transaction: sequelizeTransaction
        })
      }

      // Use SC transaction for UserBonus if available, otherwise GC transaction
      const bonusTransaction = scTransaction || gcTransaction

      // Calculate expiresAt for UserBonus (optional)
      let userBonusExpiresAt = null
      if (newUserBonus.daysToClear && newUserBonus.daysToClear > 0) {
        userBonusExpiresAt = walletSource?.expiresAt || new Date(new Date().getTime() + (newUserBonus.daysToClear * 24 * 60 * 60 * 1000))
      }

      // Create UserBonus record for backward compatibility
      await UserBonusModel.create({
        status: BONUS_STATUS.ACTIVE,
        wageringStatus: WAGERING_STATUS.ACTIVE,
        amountToWager: times(bonusAmount, +newUserBonus.wageringMultiplier),
        expiresAt: userBonusExpiresAt,
        bonusAmount,
        userId,
        bonusId: newUserBonus.id,
        bonusType: BONUS_TYPES.REGISTRATION,
        transactionId: bonusTransaction.transactionId
      },
      {
        transaction: sequelizeTransaction
      })

      return {
        walletSourceId: walletSource?.id,
        bonusAmount,
        bonusChips,
        requiredPlaythrough: walletSource?.requiredPlaythrough || 0,
        scCoin: scWallet?.scCoin, // Return updated scCoin breakdown
        message: `Welcome bonus distributed: ${bonusAmount} SC and ${bonusChips} GC`
      }
    } catch (error) {
      console.error('DistributeRegistrationBonusService Error:', error)
      return this.addError('DistributeRegistrationBonusServiceError', error)
    }
  }
}
