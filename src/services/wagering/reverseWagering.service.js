import ServiceBase from '../../libs/serviceBase'
import { WALLET_SOURCE_STATUS } from '../../libs/constants'
import { minus } from 'number-precision'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

/**
 * Service to reverse wagering progress when a bet is cancelled/refunded
 * This subtracts from completedPlaythrough and adjusts redeemableAmount
 *
 * @export
 * @class ReverseWageringService
 * @extends {ServiceBase}
 */
export default class ReverseWageringService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel
      },
      sequelizeTransaction
    } = this.context

    const { userId, userWalletId, betAmount } = this.args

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
      order: [['createdAt', 'DESC']], // Process newest sources first for reversal
      transaction: sequelizeTransaction
    })

    if (activeSources.length === 0) {
      // No active sources to reverse
      return { message: 'No active sources to reverse' }
    }

    try {
      let remainingToReverse = betAmount
      const updatedSources = []

      for (const source of activeSources) {
        if (remainingToReverse <= 0) break

        // Calculate how much was contributed to this source
        // Can't reverse more than what was completed
        const amountToReverse = Math.min(source.completedPlaythrough, remainingToReverse)

        if (amountToReverse <= 0) continue

        // Subtract from completed playthrough
        source.completedPlaythrough = Math.max(0, minus(source.completedPlaythrough, amountToReverse))

        // Recalculate redeemable amount based on new progress
        const progress = source.requiredPlaythrough > 0
          ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
          : 0

        source.redeemableAmount = source.initialAmount * progress

        await source.save({ transaction: sequelizeTransaction })

        updatedSources.push({
          id: source.id,
          sourceType: source.sourceType,
          completedPlaythrough: source.completedPlaythrough,
          requiredPlaythrough: source.requiredPlaythrough,
          redeemableAmount: source.redeemableAmount,
          reversed: amountToReverse
        })

        remainingToReverse = minus(remainingToReverse, amountToReverse)
      }

      // Sync wallet.scCoin fields with wallet_sources after reversal
      await syncWalletSourceToScCoin({
        wallet: userWallet,
        WalletSourceModel,
        transaction: sequelizeTransaction
      })

      return {
        message: 'Wagering reversed successfully',
        sourcesUpdated: updatedSources.length,
        totalReversed: betAmount - remainingToReverse,
        sources: updatedSources
      }
    } catch (error) {
      console.error('ReverseWageringService Error:', error)
      return this.addError('WageringReversalErrorType', error.message || 'Error reversing wagering')
    }
  }
}
