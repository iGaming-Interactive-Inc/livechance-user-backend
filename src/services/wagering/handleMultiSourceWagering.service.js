import ServiceBase from '../../libs/serviceBase'
import { WALLET_SOURCE_STATUS } from '../../libs/constants'
import { plus, minus, times, divide } from 'number-precision'
import WageringEmitter from '../../socket-resources/emitters/wagering.emitter'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

/**
 * Service to handle wagering across multiple wallet sources
 * Replaces HandleBonusWageringService with multi-source support
 * @export
 * @class HandleMultiSourceWageringService
 * @extends {ServiceBase}
 */
export default class HandleMultiSourceWageringService extends ServiceBase {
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
      order: [['createdAt', 'ASC']], // Process oldest sources first
      transaction: sequelizeTransaction
    })

    if (activeSources.length === 0) {
      // No active sources to track wagering
      return { message: 'No active sources to track' }
    }

    try {
      // Calculate total remaining playthrough across all sources
      let totalRemainingPlaythrough = 0
      for (const source of activeSources) {
        const remaining = minus(source.requiredPlaythrough, source.completedPlaythrough)
        if (remaining > 0) {
          totalRemainingPlaythrough = plus(totalRemainingPlaythrough, remaining)
        }
      }

      if (totalRemainingPlaythrough <= 0) {
        // All sources fully played through
        return { message: 'All sources completed' }
      }

      // Distribute bet amount proportionally across sources
      let remainingBetAmount = betAmount
      const updatedSources = []

      for (const source of activeSources) {
        if (remainingBetAmount <= 0) break

        const remainingPlaythrough = minus(source.requiredPlaythrough, source.completedPlaythrough)
        
        if (remainingPlaythrough > 0) {
          // Calculate proportion of this source's remaining playthrough
          const proportion = divide(remainingPlaythrough, totalRemainingPlaythrough)
          
          // Amount to contribute to this source
          const contributionAmount = times(betAmount, proportion)
          const actualContribution = Math.min(contributionAmount, remainingPlaythrough, remainingBetAmount)

          // Update completed playthrough
          source.completedPlaythrough = plus(source.completedPlaythrough, actualContribution)
          
          // Calculate new redeemable amount
          const progress = divide(source.completedPlaythrough, source.requiredPlaythrough)
          source.redeemableAmount = times(source.initialAmount, Math.min(progress, 1))

          // Check if source is now complete
          if (source.completedPlaythrough >= source.requiredPlaythrough) {
            source.status = WALLET_SOURCE_STATUS.COMPLETED
            source.redeemableAmount = source.initialAmount
          }

          await source.save({ transaction: sequelizeTransaction })
          updatedSources.push({
            id: source.id,
            sourceType: source.sourceType,
            completedPlaythrough: source.completedPlaythrough,
            requiredPlaythrough: source.requiredPlaythrough,
            status: source.status,
            contribution: actualContribution
          })

          remainingBetAmount = minus(remainingBetAmount, actualContribution)
        }
      }

      // Sync wallet.scCoin fields with wallet_sources after wagering updates
      await syncWalletSourceToScCoin({
        wallet: userWallet,
        WalletSourceModel,
        transaction: sequelizeTransaction
      })

      // Emit wagering update for first source (for compatibility with existing UI)
      if (updatedSources.length > 0) {
        const firstSource = activeSources[0]
        WageringEmitter.emitWagering({
          id: firstSource.id,
          sourceType: firstSource.sourceType,
          amountToWager: firstSource.requiredPlaythrough,
          wageredAmount: firstSource.completedPlaythrough,
          status: firstSource.status
        }, userId)
      }

      return {
        message: 'Wagering tracked successfully',
        sourcesUpdated: updatedSources.length,
        totalBetAmount: betAmount,
        sources: updatedSources,
        scCoin: userWallet.scCoin // Return updated scCoin breakdown
      }
    } catch (error) {
      console.error('HandleMultiSourceWageringService Error:', error)
      return this.addError('WageringTrackingErrorType', error.message || 'Error tracking wagering')
    }
  }
}
