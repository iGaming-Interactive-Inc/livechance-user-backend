import { Op } from 'sequelize'
import { SOURCE_TYPES, WALLET_SOURCE_STATUS } from '../libs/constants'

/**
 * Mapping of source types to scCoin fields
 *
 * PSC (Purchased Sweep Coins): Total amount from all purchases (record-keeping)
 * WSC (Withdrawable Sweep Coins): Total redeemable amount from purchases + welcome + referral bonuses
 * BSC (Bonus Sweep Coins): Redeemable amount from cashback/festive bonuses
 *
 * Note: PSC is for tracking purchase history. WSC includes PSC's redeemable amount since purchases are withdrawable.
 */
export const SOURCE_TYPE_TO_COIN_FIELD = {
  deposit: 'psc',      // Purchased Sweep Coins - tracks purchase amount
  welcome: 'wsc',       // Withdrawable Sweep Coins (welcome bonus) - uses redeemable amount
  referral: 'wsc',      // Withdrawable Sweep Coins (referral bonus) - uses redeemable amount
  cashback: 'bsc',      // Bonus Sweep Coins (cashback) - uses redeemable amount
  festive: 'bsc'        // Bonus Sweep Coins (festive) - uses redeemable amount
}

/**
 * Helper function to sync wallet_sources to wallet.scCoin fields
 * This keeps the aggregated balances (psc, wsc, bsc) in sync with individual sources
 *
 * NEW LOGIC (fixing profit/loss tracking):
 * - PSC: Sum of total initialAmount from all purchase sources (for tracking purchase history)
 * - WSC: Sum of redeemable amount (locked portion based on playthrough) + profit (immediately withdrawable)
 * - BSC: Sum of redeemable amount (locked portion based on playthrough) + profit (immediately withdrawable)
 *
 * Key changes:
 * 1. Uses currentBalance instead of initialAmount to track actual remaining balance
 * 2. Calculates locked portion based on playthrough progress
 * 3. Profit (currentBalance - locked) is immediately added to WSC/BSC
 *
 * @param {Object} params
 * @param {Object} params.wallet - Wallet model instance
 * @param {Object} params.WalletSourceModel - WalletSource model
 * @param {Object} params.transaction - Sequelize transaction
 * @returns {Promise<Object>} Updated scCoin object
 */
export async function syncWalletSourceToScCoin ({ wallet, WalletSourceModel, transaction }) {
  // Fetch all active wallet sources for this wallet
  const walletSources = await WalletSourceModel.findAll({
    where: {
      walletId: wallet.id,
      status: {
        [Op.in]: ['active', 'completed'] // Include both active and completed
      }
    },
    transaction
  })

  // Calculate totals for each coin type
  const totals = {
    psc: 0, // Total purchased SC (for record-keeping)
    wsc: 0, // Total withdrawable SC (redeemable + profit)
    bsc: 0  // Bonus SC (redeemable + profit)
  }

  let totalSourcesBalance = 0 // Sum of all currentBalance from sources

  for (const source of walletSources) {
    const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]
    if (!coinField) continue

    // Track total balance from sources
    totalSourcesBalance += source.currentBalance || source.initialAmount

    // Calculate playthrough progress
    const progress = source.requiredPlaythrough > 0
      ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
      : 0

    // Calculate locked portion (what's still locked due to playthrough requirement)
    // lockedAmount decreases as playthrough progresses
    const lockedAmount = source.initialAmount * (1 - progress)

    // Calculate redeemable portion (unlocked through playthrough)
    // This is the portion of the initial bonus that's now withdrawable
    const redeemableFromPlaythrough = source.initialAmount * progress

    // Calculate profit (if currentBalance > initialAmount, user won more than they started with)
    // Profit is ALWAYS immediately withdrawable
    const profit = Math.max(0, source.currentBalance - source.initialAmount)

    // Total redeemable for this source = unlocked portion + profit
    // BUT: if currentBalance < lockedAmount, user lost money and can't even withdraw the unlocked portion fully
    let totalRedeemable = 0
    if (source.currentBalance >= source.initialAmount) {
      // User has profit - can withdraw unlocked portion + profit
      totalRedeemable = redeemableFromPlaythrough + profit
    } else if (source.currentBalance > lockedAmount) {
      // User lost some, but has more than locked amount - can withdraw (currentBalance - lockedAmount)
      totalRedeemable = Math.max(0, source.currentBalance - lockedAmount)
    } else {
      // User lost too much - currentBalance <= lockedAmount, nothing withdrawable yet
      totalRedeemable = 0
    }

    // Add to appropriate totals
    if (source.sourceType === SOURCE_TYPES.DEPOSIT) {
      // Track total purchase amount in PSC
      totals.psc += source.initialAmount
      // Also add redeemable amount to WSC (purchases are withdrawable)
      totals.wsc += totalRedeemable
    } else if (coinField === 'wsc') {
      // Welcome/Referral bonuses - add redeemable to WSC
      totals.wsc += totalRedeemable
    } else if (coinField === 'bsc') {
      // Cashback/Festive bonuses - add redeemable to BSC
      totals.bsc += totalRedeemable
    }
  }

  // RECONCILIATION: Handle discrepancy between wallet and sources
  // Case 1: wallet.amount > totalSourcesBalance → User won more (untracked profit)
  // Case 2: wallet.amount < totalSourcesBalance → User lost more (need to reduce redeemable)
  const balanceDiscrepancy = wallet.amount - totalSourcesBalance

  if (balanceDiscrepancy > 0) {
    // Untracked profit - add to WSC
    totals.wsc += balanceDiscrepancy
    console.log(`⚠️ Reconciliation: Added ${balanceDiscrepancy} SC of untracked profit to WSC for user wallet ${wallet.id}`)
  } else if (balanceDiscrepancy < 0) {
    // Untracked losses - proportionally reduce redeemable amounts
    const lossAmount = Math.abs(balanceDiscrepancy)
    const totalRedeemableBeforeLoss = totals.psc + totals.wsc + totals.bsc

    if (totalRedeemableBeforeLoss > 0) {
      // Proportionally reduce each coin type
      const reductionRatio = Math.min(1, lossAmount / totalRedeemableBeforeLoss)

      totals.psc = Math.max(0, totals.psc * (1 - reductionRatio))
      totals.wsc = Math.max(0, totals.wsc * (1 - reductionRatio))
      totals.bsc = Math.max(0, totals.bsc * (1 - reductionRatio))

      console.log(`⚠️ Reconciliation: Reduced redeemable by ${lossAmount} SC due to untracked losses for user wallet ${wallet.id}`)
    }
  }

  // CRITICAL: Ensure redeemable never exceeds actual wallet balance
  const totalRedeemable = totals.wsc + totals.bsc
  if (totalRedeemable > wallet.amount) {
    // Cap redeemable to actual balance
    const excessRatio = wallet.amount / totalRedeemable
    totals.wsc = totals.wsc * excessRatio
    totals.bsc = totals.bsc * excessRatio
    console.log(`⚠️ Safety Cap: Reduced redeemable to match wallet balance ${wallet.amount} for user wallet ${wallet.id}`)
  }

  // Update wallet scCoin field
  const updatedScCoin = {
    psc: totals.psc,
    wsc: totals.wsc,
    bsc: totals.bsc
  }

  await wallet.update(
    { scCoin: updatedScCoin },
    { transaction }
  )

  return updatedScCoin
}

/**
 * Calculate redeemable amounts for each coin type
 * NEW LOGIC: Uses currentBalance to track actual withdrawable amounts
 *
 * @param {Object} params
 * @param {Array} params.walletSources - Array of wallet source instances
 * @returns {Object} Breakdown of redeemable amounts
 */
export function calculateRedeemableBreakdown (walletSources) {
  const breakdown = {
    psc: { total: 0, redeemable: 0, locked: 0, progress: 0, currentBalance: 0, profit: 0 },
    wsc: { total: 0, redeemable: 0, locked: 0, progress: 0, currentBalance: 0, profit: 0 },
    bsc: { total: 0, redeemable: 0, locked: 0, progress: 0, currentBalance: 0, profit: 0 }
  }

  for (const source of walletSources) {
    const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]
    if (!coinField) continue

    // Calculate playthrough progress
    const progress = source.requiredPlaythrough > 0
      ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
      : 0

    // Calculate locked portion (what's still locked due to playthrough requirement)
    const lockedAmount = source.initialAmount * (1 - progress)

    // Calculate profit (if currentBalance > initialAmount, user won more than they started with)
    const profit = Math.max(0, source.currentBalance - source.initialAmount)

    // Calculate redeemable amount
    let redeemable = 0
    if (source.currentBalance >= source.initialAmount) {
      // User has profit - can withdraw unlocked portion + profit
      const redeemableFromPlaythrough = source.initialAmount * progress
      redeemable = redeemableFromPlaythrough + profit
    } else if (source.currentBalance > lockedAmount) {
      // User lost some, but has more than locked amount
      redeemable = Math.max(0, source.currentBalance - lockedAmount)
    } else {
      // User lost too much - nothing withdrawable yet
      redeemable = 0
    }

    // Aggregate by coin type
    if (source.sourceType === SOURCE_TYPES.DEPOSIT) {
      // Track total purchase amount in PSC (for record-keeping)
      breakdown.psc.total += source.initialAmount
      breakdown.psc.currentBalance += source.currentBalance
      breakdown.psc.redeemable += redeemable
      breakdown.psc.locked += Math.max(0, lockedAmount)
      breakdown.psc.profit += profit

      // IMPORTANT: WSC only gets the REDEEMABLE portion from deposits, not locked!
      // WSC = Withdrawable Sweep Coins (only what user can actually withdraw)
      // We don't add initialAmount/locked to WSC totals to avoid double-counting locked amounts
      breakdown.wsc.redeemable += redeemable
      breakdown.wsc.profit += profit
    } else if (coinField === 'wsc') {
      // Welcome/Referral bonuses - add to WSC
      breakdown.wsc.total += source.initialAmount
      breakdown.wsc.currentBalance += source.currentBalance
      breakdown.wsc.redeemable += redeemable
      breakdown.wsc.locked += Math.max(0, lockedAmount)
      breakdown.wsc.profit += profit
    } else if (coinField === 'bsc') {
      // Cashback/Festive bonuses - add to BSC
      breakdown.bsc.total += source.initialAmount
      breakdown.bsc.currentBalance += source.currentBalance
      breakdown.bsc.redeemable += redeemable
      breakdown.bsc.locked += Math.max(0, lockedAmount)
      breakdown.bsc.profit += profit
    }
  }

  // Calculate overall progress percentage for each type
  for (const coinType of ['psc', 'wsc', 'bsc']) {
    if (breakdown[coinType].total > 0) {
      breakdown[coinType].progress = (breakdown[coinType].redeemable / breakdown[coinType].total) * 100
    }
  }

  return breakdown
}

/**
 * Calculate balance discrepancy (difference between wallet and sources)
 * This handles cases where game services haven't been updated to track balance changes
 *
 * @param {Object} params
 * @param {Object} params.wallet - Wallet instance
 * @param {Array} params.walletSources - Array of wallet source instances
 * @returns {number} Balance discrepancy (positive = untracked profit, negative = untracked losses)
 */
export function calculateUntrackedProfit ({ wallet, walletSources }) {
  // Sum of all currentBalance from sources
  let totalSourcesBalance = 0
  for (const source of walletSources) {
    totalSourcesBalance += source.currentBalance || source.initialAmount
  }

  // Positive = untracked profit, Negative = untracked losses
  return wallet.amount - totalSourcesBalance
}

/**
 * Get total redeemable amount across all sources
 *
 * @param {Object} breakdown - Output from calculateRedeemableBreakdown
 * @returns {number} Total redeemable amount
 *
 * Note: WSC already includes PSC's redeemable amount, so we don't add PSC separately
 */
export function getTotalRedeemable (breakdown) {
  return breakdown.wsc.redeemable + breakdown.bsc.redeemable
}

/**
 * Proportionally deduct amount from wallet sources
 * Updates both wallet_sources and wallet.scCoin fields
 *
 * @param {Object} params
 * @param {number} params.amount - Amount to deduct
 * @param {Array} params.walletSources - Active wallet sources
 * @param {Object} params.wallet - Wallet instance
 * @param {Object} params.WalletSourceModel - WalletSource model
 * @param {Object} params.transaction - Sequelize transaction
 * @returns {Promise<Array>} Updated sources
 */
export async function deductFromWalletSources ({ amount, walletSources, wallet, WalletSourceModel, transaction }) {
  let remainingToDeduct = amount
  const updatedSources = []

  // Calculate breakdown to deduct proportionally
  const breakdown = calculateRedeemableBreakdown(walletSources)
  const totalRedeemable = getTotalRedeemable(breakdown)

  if (totalRedeemable < amount) {
    throw new Error(`Insufficient redeemable balance. Available: ${totalRedeemable}, Requested: ${amount}`)
  }

  // Deduct from each source proportionally based on redeemable amount
  for (const source of walletSources) {
    if (remainingToDeduct <= 0) break

    // Calculate redeemable for this source
    const progress = source.requiredPlaythrough > 0
      ? source.completedPlaythrough / source.requiredPlaythrough
      : 0

    let sourceRedeemable = 0
    if (source.completedPlaythrough >= source.requiredPlaythrough) {
      sourceRedeemable = source.initialAmount
    } else if (source.completedPlaythrough > 0) {
      sourceRedeemable = source.initialAmount * progress
    }

    if (sourceRedeemable <= 0) continue

    // Calculate proportion to deduct from this source
    const proportion = sourceRedeemable / totalRedeemable
    const toDeductFromSource = Math.min(sourceRedeemable, amount * proportion)

    // Deduct from source
    const newInitialAmount = source.initialAmount - toDeductFromSource
    const newRedeemableAmount = source.redeemableAmount - toDeductFromSource

    // Mark as REDEEMED if fully depleted, otherwise keep current status
    const newStatus = newInitialAmount <= 0.01 ? WALLET_SOURCE_STATUS.REDEEMED : source.status

    await source.update({
      initialAmount: Math.max(0, newInitialAmount),
      redeemableAmount: Math.max(0, newRedeemableAmount),
      status: newStatus
    }, { transaction })

    updatedSources.push(source)
    remainingToDeduct -= toDeductFromSource
  }

  // Sync wallet.scCoin fields after deduction
  await syncWalletSourceToScCoin({ wallet, WalletSourceModel, transaction })

  return updatedSources
}
