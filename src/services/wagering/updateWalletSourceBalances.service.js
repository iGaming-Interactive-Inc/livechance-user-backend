import ServiceBase from '../../libs/serviceBase'
import { WALLET_SOURCE_STATUS } from '../../libs/constants'
import { plus, minus, times, divide } from 'number-precision'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

/**
 * Service to update currentBalance in wallet_sources when bets win/lose
 * This ensures accurate tracking of actual balances for redemption calculations
 *
 * Key logic:
 * 1. Bet placed: Deduct bet amount proportionally from all active sources
 * 2. Bet won: Add winning amount proportionally to all active sources
 * 3. Always update currentBalance to reflect actual remaining balance
 *
 * @export
 * @class UpdateWalletSourceBalancesService
 * @extends {ServiceBase}
 */
export default class UpdateWalletSourceBalancesService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel
      },
      sequelizeTransaction
    } = this.context

    const { userId, userWalletId, changeAmount, changeType } = this.args
    // changeType: 'bet' (deduct) or 'win' (add)

    // Get user's wallet
    const userWallet = await WalletModel.findOne({
      where: { id: userWalletId, ownerId: userId },
      transaction: sequelizeTransaction
    })

    if (!userWallet) {
      return this.addError('WalletNotFoundErrorType', 'Wallet not found')
    }

    // Get all active wallet sources for this user
    const activeSources = await WalletSourceModel.findAll({
      where: {
        userId,
        walletId: userWallet.id,
        status: WALLET_SOURCE_STATUS.ACTIVE
      },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
      order: [['createdAt', 'ASC']], // Process oldest sources first
      transaction: sequelizeTransaction
    })

    if (activeSources.length === 0) {
      // No active sources to update
      return { message: 'No active sources to update' }
    }

    try {
      // Calculate total current balance across all sources
      let totalCurrentBalance = 0
      for (const source of activeSources) {
        totalCurrentBalance = plus(totalCurrentBalance, source.currentBalance || source.initialAmount)
      }

      if (totalCurrentBalance <= 0) {
        return { message: 'No balance to update' }
      }

      const updatedSources = []

      for (const source of activeSources) {
        // Use currentBalance, or fallback to initialAmount if not set
        const sourceCurrentBalance = source.currentBalance || source.initialAmount

        if (sourceCurrentBalance <= 0) continue

        // Calculate proportion of this source's balance relative to total
        const proportion = divide(sourceCurrentBalance, totalCurrentBalance)

        // Amount to change for this source
        const sourceChangeAmount = times(changeAmount, proportion)

        let newCurrentBalance = 0
        if (changeType === 'bet') {
          // Deduct bet amount
          newCurrentBalance = minus(sourceCurrentBalance, sourceChangeAmount)
        } else if (changeType === 'win') {
          // Add winning amount
          newCurrentBalance = plus(sourceCurrentBalance, sourceChangeAmount)
        } else {
          continue
        }

        // Ensure balance doesn't go negative
        newCurrentBalance = Math.max(0, newCurrentBalance)

        // Update source
        await source.update({
          currentBalance: newCurrentBalance
        }, { transaction: sequelizeTransaction })

        updatedSources.push({
          id: source.id,
          sourceType: source.sourceType,
          initialAmount: source.initialAmount,
          currentBalance: newCurrentBalance,
          changeAmount: sourceChangeAmount,
          proportion: `${(proportion * 100).toFixed(2)}%`
        })
      }

      // Sync wallet.scCoin fields after balance updates
      await syncWalletSourceToScCoin({
        wallet: userWallet,
        WalletSourceModel,
        transaction: sequelizeTransaction
      })

      return {
        message: `Wallet source balances updated successfully (${changeType})`,
        sourcesUpdated: updatedSources.length,
        totalChangeAmount: changeAmount,
        changeType,
        sources: updatedSources,
        scCoin: userWallet.scCoin // Return updated scCoin breakdown
      }
    } catch (error) {
      console.error('UpdateWalletSourceBalancesService Error:', error)
      return this.addError('BalanceUpdateErrorType', error.message || 'Error updating balances')
    }
  }
}
