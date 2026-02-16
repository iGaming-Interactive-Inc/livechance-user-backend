import ServiceBase from '../../libs/serviceBase'
import { MINIMUM_REDEMPTION_AMOUNT, WALLET_SOURCE_STATUS, TRANSACTION_STATUS, TRANSACTION_TYPES, PAYMENT_METHODS, PAYMENT_GATEWAY } from '../../libs/constants'
import { divide, times } from 'number-precision'
import { Op } from 'sequelize'
import { calculateRedeemableBreakdown, getTotalRedeemable, SOURCE_TYPE_TO_COIN_FIELD, calculateUntrackedProfit, syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

/**
 * Service to calculate redeemable balance from all wallet sources
 * @export
 * @class CalculateRedeemableBalanceService
 * @extends {ServiceBase}
 */
export default class CalculateRedeemableBalanceService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        PaymentTransaction: PaymentTransactionModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const { userId } = this.args

    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    })

    if (!user?.isWithdrawEnabled) {
      return {
        isEligible: false,
        totalBalance: 0,
        redeemableBalance: 0,
        lockedBalance: 0,
        minimumRequired: MINIMUM_REDEMPTION_AMOUNT,
        message: 'Withdrawals are not enabled for this user',
        breakdown: []
      }
    }

    // Get user's SC wallet
    const scWallet = await WalletModel.findOne({
      where: { ownerId: userId },
      include: [
        {
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }
      ],
      transaction: sequelizeTransaction
    })

    if (!scWallet) {
      return {
        isEligible: false,
        totalBalance: 0,
        redeemableBalance: 0,
        lockedBalance: 0,
        minimumRequired: MINIMUM_REDEMPTION_AMOUNT,
        message: 'SC wallet not found',
        breakdown: []
      }
    }

    // Get all active AND completed wallet sources for this user
    // COMPLETED sources are eligible for redemption (playthrough requirement met)
    const walletSources = await WalletSourceModel.findAll({
      where: {
        userId,
        walletId: scWallet.id,
        status: {
          [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
        }
      },
      transaction: sequelizeTransaction
    })

    // Calculate redeemable breakdown by coin type (psc, wsc, bsc)
    const coinTypeBreakdown = calculateRedeemableBreakdown(walletSources)
    let totalRedeemable = getTotalRedeemable(coinTypeBreakdown)

    // IMPORTANT: Only count PSC locked + BSC locked (not WSC locked)
    // WSC redeemable already includes deposits, so counting WSC locked would double-count
    const totalLocked = coinTypeBreakdown.psc.locked + coinTypeBreakdown.bsc.locked

    // RECONCILIATION: Handle discrepancy between wallet and sources
    const balanceDiscrepancy = calculateUntrackedProfit({ wallet: scWallet, walletSources })
    let adjustmentNote = ''

    if (balanceDiscrepancy > 0) {
      // Untracked profit - add to WSC
      coinTypeBreakdown.wsc.redeemable += balanceDiscrepancy
      coinTypeBreakdown.wsc.profit += balanceDiscrepancy
      totalRedeemable += balanceDiscrepancy
      adjustmentNote = ` (includes ${balanceDiscrepancy.toFixed(2)} SC untracked profit)`
      console.log(`⚠️ Reconciliation: Added ${balanceDiscrepancy} SC of untracked profit for user ${userId}`)
    } else if (balanceDiscrepancy < 0) {
      // Untracked losses - reduce redeemable proportionally
      const lossAmount = Math.abs(balanceDiscrepancy)

      if (totalRedeemable > 0) {
        const reductionRatio = Math.min(1, lossAmount / totalRedeemable)

        // Reduce each coin type proportionally
        coinTypeBreakdown.psc.redeemable = Math.max(0, coinTypeBreakdown.psc.redeemable * (1 - reductionRatio))
        coinTypeBreakdown.wsc.redeemable = Math.max(0, coinTypeBreakdown.wsc.redeemable * (1 - reductionRatio))
        coinTypeBreakdown.bsc.redeemable = Math.max(0, coinTypeBreakdown.bsc.redeemable * (1 - reductionRatio))

        totalRedeemable = getTotalRedeemable(coinTypeBreakdown)
        adjustmentNote = ` (reduced by ${lossAmount.toFixed(2)} SC due to untracked losses)`
        console.log(`⚠️ Reconciliation: Reduced redeemable by ${lossAmount} SC due to untracked losses for user ${userId}`)
      }
    }

    // CRITICAL SAFETY: Ensure redeemable NEVER exceeds actual wallet balance
    if (totalRedeemable > scWallet.amount) {
      const excessRatio = scWallet.amount / totalRedeemable

      coinTypeBreakdown.psc.redeemable = coinTypeBreakdown.psc.redeemable * excessRatio
      coinTypeBreakdown.wsc.redeemable = coinTypeBreakdown.wsc.redeemable * excessRatio
      coinTypeBreakdown.bsc.redeemable = coinTypeBreakdown.bsc.redeemable * excessRatio

      totalRedeemable = scWallet.amount
      adjustmentNote = ' (capped to wallet balance)'
      console.log(`⚠️ Safety Cap: Capped redeemable to wallet balance ${scWallet.amount} for user ${userId}`)
    }

    const untrackedProfit = Math.max(0, balanceDiscrepancy)

    // Detailed breakdown by individual sources
    const sourcesBreakdown = []
    for (const source of walletSources) {
      const progress = source.requiredPlaythrough > 0
        ? Math.min(divide(source.completedPlaythrough, source.requiredPlaythrough), 1)
        : 0

      // Use currentBalance (fallback to initialAmount for backward compatibility)
      const currentBalance = source.currentBalance || source.initialAmount

      // Calculate locked portion based on playthrough progress
      const lockedAmount = source.initialAmount * (1 - progress)

      // Calculate profit
      const profit = Math.max(0, currentBalance - source.initialAmount)

      // Calculate redeemable amount based on NEW logic
      let redeemable = 0
      if (currentBalance >= source.initialAmount) {
        // User has profit - can withdraw unlocked portion + profit
        const redeemableFromPlaythrough = source.initialAmount * progress
        redeemable = redeemableFromPlaythrough + profit
      } else if (currentBalance > lockedAmount) {
        // User lost some, but has more than locked amount
        redeemable = Math.max(0, currentBalance - lockedAmount)
      } else {
        // User lost too much - nothing withdrawable yet
        redeemable = 0
      }

      const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]

      sourcesBreakdown.push({
        id: source.id,
        sourceType: source.sourceType,
        coinField, // 'psc', 'wsc', or 'bsc'
        initialAmount: source.initialAmount,
        currentBalance: currentBalance,
        redeemableAmount: redeemable,
        lockedAmount: Math.max(0, lockedAmount),
        profit: profit,
        progress: `${Math.round(progress * 100)}%`,
        requiredPlaythrough: source.requiredPlaythrough,
        completedPlaythrough: source.completedPlaythrough,
        turnaroundMultiplier: source.turnaroundMultiplier,
        createdAt: source.createdAt
      })
    }

    // Sync wallet.scCoin to ensure it reflects current redeemable amounts
    await syncWalletSourceToScCoin({
      wallet: scWallet,
      WalletSourceModel,
      transaction: sequelizeTransaction
    })

    // Reload wallet to get updated scCoin values
    await scWallet.reload({ transaction: sequelizeTransaction })

    // Calculate total redeemed amount (sum of all completed redemptions)
    const redeemedAmount = await PaymentTransactionModel.sum('amount', {
      where: {
        actioneeId: userId,
        paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.REDEMPTION,
        status: {
          [Op.in]: [TRANSACTION_STATUS.COMPLETED, TRANSACTION_STATUS.PROCESSING, TRANSACTION_STATUS.PENDING]
        }
      },
      transaction: sequelizeTransaction
    }) || 0

    const isEligible = totalRedeemable >= MINIMUM_REDEMPTION_AMOUNT

    return {
      isEligible,
      totalBalance: scWallet.amount || 0,
      redeemableBalance: totalRedeemable,
      lockedBalance: totalLocked,
      redeemedAmount, // Total amount user has redeemed so far
      untrackedProfit: untrackedProfit, // Show untracked profit for transparency
      balanceDiscrepancy: balanceDiscrepancy, // Show full discrepancy (positive or negative)
      scCoin: scWallet.scCoin, // Include wallet's scCoin field (psc, wsc, bsc from database)
      minimumRequired: MINIMUM_REDEMPTION_AMOUNT,
      message: isEligible
        ? `You can redeem ${totalRedeemable.toFixed(2)} SC ($${totalRedeemable.toFixed(2)} USD)${adjustmentNote}`
        : `You need at least ${MINIMUM_REDEMPTION_AMOUNT} SC to redeem. Current redeemable: ${totalRedeemable.toFixed(2)} SC${adjustmentNote}`,

      // Breakdown by coin type for frontend display
      coinTypes: {
        psc: {
          total: coinTypeBreakdown.psc.total,
          redeemable: coinTypeBreakdown.psc.redeemable,
          // locked: coinTypeBreakdown.psc.locked,
          // progress: `${coinTypeBreakdown.psc.progress.toFixed(1)}%`,
          label: 'Purchased Sweep Coins'
        },
        wsc: {
          // WSC total = deposits + welcome/referral initial amounts
          total: coinTypeBreakdown.psc.total + coinTypeBreakdown.wsc.total,
          redeemable: coinTypeBreakdown.wsc.redeemable,
          // locked: coinTypeBreakdown.wsc.locked,
          // progress: coinTypeBreakdown.wsc.total > 0
          //   ? `${((coinTypeBreakdown.wsc.redeemable / (coinTypeBreakdown.psc.total + coinTypeBreakdown.wsc.total)) * 100).toFixed(1)}%`
          //   : '0.0%',
          label: 'Withdrawable Sweep Coins'
        },
        bsc: {
          total: coinTypeBreakdown.bsc.total,
          redeemable: coinTypeBreakdown.bsc.redeemable,
          // locked: coinTypeBreakdown.bsc.locked,
          // progress: `${coinTypeBreakdown.bsc.progress.toFixed(1)}%`,
          label: 'Bonus Sweep Coins'
        }
      },

      // Detailed sources breakdown
      sources: sourcesBreakdown
    }
  }
}
