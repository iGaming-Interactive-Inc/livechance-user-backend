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
  deposit: 'psc', // Purchased Sweep Coins - tracks purchase amount
  welcome: 'wsc', // Withdrawable Sweep Coins (welcome bonus) - uses redeemable amount
  referral: 'wsc', // Withdrawable Sweep Coins (referral bonus) - uses redeemable amount
  cashback: 'bsc', // Bonus Sweep Coins (cashback) - uses redeemable amount
  festive: 'bsc' // Bonus Sweep Coins (festive) - uses redeemable amount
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
    bsc: 0 // Bonus SC (redeemable + profit)
  }

  let totalSourcesBalance = 0 // Sum of all currentBalance from sources

  for (const source of walletSources) {
    const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]
    if (!coinField) continue

    // Track total balance from sources (handle null/undefined currentBalance)
    const sourceCurrentBalance = source.currentBalance ?? source.initialAmount
    totalSourcesBalance += sourceCurrentBalance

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
    const profit = Math.max(0, sourceCurrentBalance - source.initialAmount)

    // Total redeemable for this source = unlocked portion + profit
    // BUT: if currentBalance < lockedAmount, user lost money and can't even withdraw the unlocked portion fully
    let totalRedeemable = 0
    if (sourceCurrentBalance >= source.initialAmount) {
      // User has profit - can withdraw unlocked portion + profit
      totalRedeemable = redeemableFromPlaythrough + profit
    } else if (sourceCurrentBalance > lockedAmount) {
      // User lost some, but has more than locked amount - can withdraw (currentBalance - lockedAmount)
      totalRedeemable = Math.max(0, sourceCurrentBalance - lockedAmount)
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
    // FIX: Don't include PSC in total redeemable - PSC is just for record-keeping
    // WSC already includes redeemable portion from deposits
    const totalRedeemableBeforeLoss = totals.wsc + totals.bsc

    if (totalRedeemableBeforeLoss > 0) {
      // Proportionally reduce only WSC and BSC (not PSC - it's just for tracking)
      const reductionRatio = Math.min(1, lossAmount / totalRedeemableBeforeLoss)

      // PSC stays the same - it's just a record of total purchases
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

    // Handle null/undefined currentBalance
    const sourceCurrentBalance = source.currentBalance ?? source.initialAmount

    // Calculate playthrough progress
    const progress = source.requiredPlaythrough > 0
      ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
      : 0

    // Calculate locked portion (what's still locked due to playthrough requirement)
    const lockedAmount = source.initialAmount * (1 - progress)

    // Calculate profit (if currentBalance > initialAmount, user won more than they started with)
    const profit = Math.max(0, sourceCurrentBalance - source.initialAmount)

    // Calculate redeemable amount
    let redeemable = 0
    if (sourceCurrentBalance >= source.initialAmount) {
      // User has profit - can withdraw unlocked portion + profit
      const redeemableFromPlaythrough = source.initialAmount * progress
      redeemable = redeemableFromPlaythrough + profit
    } else if (sourceCurrentBalance > lockedAmount) {
      // User lost some, but has more than locked amount
      redeemable = Math.max(0, sourceCurrentBalance - lockedAmount)
    } else {
      // User lost too much - nothing withdrawable yet
      redeemable = 0
    }

    // Aggregate by coin type
    if (source.sourceType === SOURCE_TYPES.DEPOSIT) {
      // Track total purchase amount in PSC (for record-keeping)
      breakdown.psc.total += source.initialAmount
      breakdown.psc.currentBalance += sourceCurrentBalance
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
      breakdown.wsc.currentBalance += sourceCurrentBalance
      breakdown.wsc.redeemable += redeemable
      breakdown.wsc.locked += Math.max(0, lockedAmount)
      breakdown.wsc.profit += profit
    } else if (coinField === 'bsc') {
      // Cashback/Festive bonuses - add to BSC
      breakdown.bsc.total += source.initialAmount
      breakdown.bsc.currentBalance += sourceCurrentBalance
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
  // Sum of all currentBalance from sources (handle null/undefined)
  let totalSourcesBalance = 0
  for (const source of walletSources) {
    totalSourcesBalance += source.currentBalance ?? source.initialAmount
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
 * Uses pre-calculated redemption data to avoid recalculation and maintain consistency
 *
 * @param {Object} params
 * @param {number} params.amount - Amount to deduct
 * @param {Array} params.walletSources - Active wallet sources
 * @param {Object} params.wallet - Wallet instance
 * @param {Object} params.WalletSourceModel - WalletSource model
 * @param {Object} params.transaction - Sequelize transaction
 * @param {Object} params.redemptionData - Pre-calculated redemption data from CalculateRedeemableBalanceService
 * @returns {Promise<Array>} Updated sources
 */
export async function deductFromWalletSources ({ amount, walletSources, wallet, WalletSourceModel, transaction, redemptionData }) {
  console.log(`🔍 WITHDRAWAL: Starting withdrawal of ${amount} SC`)
  console.log(`🔍 WITHDRAWAL: Wallet amount before: ${wallet.amount}`)

  // Validate we have enough redeemable balance
  const totalRedeemable = redemptionData.redeemableBalance
  if (totalRedeemable < amount) {
    throw new Error(`Insufficient redeemable balance. Available: ${totalRedeemable}, Requested: ${amount}`)
  }

  // Step 1: Deduct from wallet.amount
  const newWalletAmount = Math.max(0, wallet.amount - amount)
  await wallet.update({ amount: newWalletAmount }, { transaction })
  console.log(`🔍 WITHDRAWAL: Updated wallet.amount to ${newWalletAmount}`)

  // Step 2: Build a map of source redeemable amounts from redemptionData
  const sourceRedeemableMap = {}
  for (const sourceData of redemptionData.sources) {
    sourceRedeemableMap[sourceData.id] = {
      redeemableAmount: sourceData.redeemableAmount,
      currentBalance: sourceData.currentBalance,
      initialAmount: sourceData.initialAmount,
      lockedAmount: sourceData.lockedAmount,
      isPlaythroughCompleted: sourceData.completedPlaythrough >= sourceData.requiredPlaythrough
    }
  }

  // Step 3: Deduct proportionally from each source
  let remainingToDeduct = amount
  const updatedSources = []
  const deductionBreakdown = [] // Track exactly what was deducted from each source

  for (const source of walletSources) {
    if (remainingToDeduct <= 0.001) break

    const sourceData = sourceRedeemableMap[source.id]
    if (!sourceData || sourceData.redeemableAmount <= 0.001) {
      console.log(`🔍 WITHDRAWAL: Skipping source ${source.id} - no redeemable amount`)
      continue
    }

    // Calculate how much to deduct from this source (proportionally)
    const proportion = sourceData.redeemableAmount / totalRedeemable
    const toDeduct = Math.min(sourceData.redeemableAmount, amount * proportion, remainingToDeduct)

    console.log(`🔍 WITHDRAWAL: Source ${source.id} - redeemable: ${sourceData.redeemableAmount}, proportion: ${(proportion * 100).toFixed(2)}%, deducting: ${toDeduct}`)

    // Store deduction details for potential restoration
    deductionBreakdown.push({
      sourceId: source.id,
      sourceType: source.sourceType,
      amountDeducted: toDeduct,
      currentBalanceBefore: sourceData.currentBalance,
      currentBalanceAfter: Math.max(0, sourceData.currentBalance - toDeduct)
    })

    // Update currentBalance
    const newCurrentBalance = Math.max(0, sourceData.currentBalance - toDeduct)

    // Calculate new redeemable amount after deduction
    const progress = source.requiredPlaythrough > 0
      ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
      : 0

    const newLockedAmount = source.initialAmount * (1 - progress)
    const newProfit = Math.max(0, newCurrentBalance - source.initialAmount)

    let newRedeemableAmount = 0
    if (newCurrentBalance >= source.initialAmount) {
      // Has profit - redeemable = unlocked portion + profit
      const redeemableFromPlaythrough = source.initialAmount * progress
      newRedeemableAmount = redeemableFromPlaythrough + newProfit
    } else if (newCurrentBalance > newLockedAmount) {
      // Lost some but more than locked
      newRedeemableAmount = Math.max(0, newCurrentBalance - newLockedAmount)
    } else {
      // All redeemable withdrawn
      newRedeemableAmount = 0
    }

    // Determine new status
    let newStatus = source.status
    if (newRedeemableAmount <= 0.001) {
      if (sourceData.isPlaythroughCompleted) {
        newStatus = WALLET_SOURCE_STATUS.REDEEMED
        console.log(`🔍 WITHDRAWAL: Source ${source.id} - Marking as REDEEMED (playthrough completed)`)
      } else {
        newStatus = WALLET_SOURCE_STATUS.ACTIVE
        console.log(`🔍 WITHDRAWAL: Source ${source.id} - Keeping ACTIVE (locked: ${newLockedAmount.toFixed(2)})`)
      }
    }

    // Update the source
    await source.update({
      currentBalance: Number(newCurrentBalance) || 0,
      redeemableAmount: Number(newRedeemableAmount) || 0,
      status: newStatus
    }, { transaction })

    console.log(`🔍 WITHDRAWAL: Source ${source.id} updated - currentBalance: ${newCurrentBalance}, redeemableAmount: ${newRedeemableAmount}, status: ${newStatus}`)

    updatedSources.push(source)
    remainingToDeduct -= toDeduct
  }

  console.log(`🔍 WITHDRAWAL: Remaining after deduction: ${remainingToDeduct.toFixed(4)}`)

  // Step 4: Sync wallet.scCoin fields
  const updatedScCoin = await syncWalletSourceToScCoin({ wallet, WalletSourceModel, transaction })
  console.log(`🔍 WITHDRAWAL: Updated scCoin - WSC: ${updatedScCoin.wsc}, BSC: ${updatedScCoin.bsc}`)

  return { updatedSources, deductionBreakdown }
}

/**
 * Restore amount back to wallet sources (inverse of deductFromWalletSources)
 * Used when withdrawal is rejected/cancelled/expired
 * Uses deduction breakdown to restore exact amounts that were deducted
 *
 * @param {Object} params
 * @param {number} params.amount - Total amount to restore
 * @param {Array} params.walletSources - Active/completed wallet sources
 * @param {Object} params.wallet - Wallet instance
 * @param {Object} params.WalletSourceModel - WalletSource model
 * @param {Object} params.transaction - Sequelize transaction
 * @param {Array} params.deductionBreakdown - Array of {sourceId, amountDeducted} from original deduction
 * @returns {Promise<Array>} Updated sources
 */
export async function restoreToWalletSources ({ amount, walletSources, wallet, WalletSourceModel, transaction, deductionBreakdown = null }) {
  console.log(`🔄 RESTORATION: Starting restoration of ${amount} SC`)
  console.log(`🔄 RESTORATION: Wallet amount before: ${wallet.amount}`)

  // Step 1: Add back to wallet.amount
  const newWalletAmount = wallet.amount + amount
  await wallet.update({ amount: newWalletAmount }, { transaction })
  console.log(`🔄 RESTORATION: Updated wallet.amount to ${newWalletAmount}`)

  // If no sources exist, just update wallet and return
  if (walletSources.length === 0) {
    console.log(`🔄 RESTORATION: No wallet sources to restore - only updated wallet.amount`)
    const updatedScCoin = await syncWalletSourceToScCoin({ wallet, WalletSourceModel, transaction })
    console.log(`🔄 RESTORATION: Updated scCoin - WSC: ${updatedScCoin.wsc}, BSC: ${updatedScCoin.bsc}`)
    return []
  }

  const updatedSources = []

  // CRITICAL: Use deduction breakdown for exact restoration if available
  if (deductionBreakdown && deductionBreakdown.length > 0) {
    console.log(`🔄 RESTORATION: Using deduction breakdown for exact restoration`)

    // Create a map of sources by ID for quick lookup
    const sourceMap = new Map()
    for (const source of walletSources) {
      sourceMap.set(source.id, source)
    }

    // Restore exact amounts that were deducted
    for (const deduction of deductionBreakdown) {
      const source = sourceMap.get(deduction.sourceId)
      if (!source) {
        console.warn(`🔄 RESTORATION: Source ${deduction.sourceId} not found - skipping`)
        continue
      }

      const toRestore = deduction.amountDeducted
      const sourceCurrentBalance = source.currentBalance || 0

      console.log(`🔄 RESTORATION: Source ${source.id} - restoring exact amount: ${toRestore} SC`)

      // Update currentBalance
      const newCurrentBalance = sourceCurrentBalance + toRestore

      // Calculate new redeemable amount after restoration
      const progress = source.requiredPlaythrough > 0
        ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
        : 0

      const newLockedAmount = source.initialAmount * (1 - progress)
      const newProfit = Math.max(0, newCurrentBalance - source.initialAmount)

      let newRedeemableAmount = 0
      if (newCurrentBalance >= source.initialAmount) {
        // Has profit - redeemable = unlocked portion + profit
        const redeemableFromPlaythrough = source.initialAmount * progress
        newRedeemableAmount = redeemableFromPlaythrough + newProfit
      } else if (newCurrentBalance > newLockedAmount) {
        // Lost some but more than locked
        newRedeemableAmount = Math.max(0, newCurrentBalance - newLockedAmount)
      } else {
        // Still below locked amount
        newRedeemableAmount = 0
      }

      // Determine new status
      let newStatus = source.status

      // If source was marked as REDEEMED but now has balance, revert to ACTIVE or COMPLETED
      if (source.status === WALLET_SOURCE_STATUS.REDEEMED && newCurrentBalance > 0.001) {
        if (progress >= 1) {
          newStatus = WALLET_SOURCE_STATUS.COMPLETED
          console.log(`🔄 RESTORATION: Source ${source.id} - Reverting from REDEEMED to COMPLETED`)
        } else {
          newStatus = WALLET_SOURCE_STATUS.ACTIVE
          console.log(`🔄 RESTORATION: Source ${source.id} - Reverting from REDEEMED to ACTIVE`)
        }
      }

      // Update the source
      await source.update({
        currentBalance: Number(newCurrentBalance) || 0,
        redeemableAmount: Number(newRedeemableAmount) || 0,
        status: newStatus
      }, { transaction })

      console.log(`🔄 RESTORATION: Source ${source.id} updated - currentBalance: ${newCurrentBalance}, redeemableAmount: ${newRedeemableAmount}, status: ${newStatus}`)

      updatedSources.push(source)
    }
  } else {
    // FALLBACK: Proportional restoration based on current balance (less accurate)
    console.warn(`⚠️ RESTORATION: No deduction breakdown available - using fallback proportional restoration`)

    // Calculate total current balance across all sources
    let totalCurrentBalance = 0
    for (const source of walletSources) {
      totalCurrentBalance += source.currentBalance || 0
    }

    if (totalCurrentBalance === 0) {
      console.warn(`⚠️ RESTORATION: No current balance in sources - cannot restore proportionally`)
      const updatedScCoin = await syncWalletSourceToScCoin({ wallet, WalletSourceModel, transaction })
      console.log(`🔄 RESTORATION: Updated scCoin - WSC: ${updatedScCoin.wsc}, BSC: ${updatedScCoin.bsc}`)
      return []
    }

    // Step 3: Restore proportionally to each source based on their current balance
    let remainingToRestore = amount

    for (const source of walletSources) {
      if (remainingToRestore <= 0.001) break

      const sourceCurrentBalance = source.currentBalance || 0
      if (sourceCurrentBalance <= 0.001) {
        console.log(`🔄 RESTORATION: Skipping source ${source.id} - no current balance`)
        continue
      }

      // Calculate proportion based on current balance
      const proportion = sourceCurrentBalance / totalCurrentBalance
      const toRestore = Math.min(amount * proportion, remainingToRestore)

      console.log(`🔄 RESTORATION: Source ${source.id} - currentBalance: ${sourceCurrentBalance}, proportion: ${(proportion * 100).toFixed(2)}%, restoring: ${toRestore}`)

      // Update currentBalance
      const newCurrentBalance = sourceCurrentBalance + toRestore

      // Calculate new redeemable amount after restoration
      const progress = source.requiredPlaythrough > 0
        ? Math.min(source.completedPlaythrough / source.requiredPlaythrough, 1)
        : 0

      const newLockedAmount = source.initialAmount * (1 - progress)
      const newProfit = Math.max(0, newCurrentBalance - source.initialAmount)

      let newRedeemableAmount = 0
      if (newCurrentBalance >= source.initialAmount) {
        // Has profit - redeemable = unlocked portion + profit
        const redeemableFromPlaythrough = source.initialAmount * progress
        newRedeemableAmount = redeemableFromPlaythrough + newProfit
      } else if (newCurrentBalance > newLockedAmount) {
        // Lost some but more than locked
        newRedeemableAmount = Math.max(0, newCurrentBalance - newLockedAmount)
      } else {
        // Still below locked amount
        newRedeemableAmount = 0
      }

      // Determine new status
      let newStatus = source.status

      // If source was marked as REDEEMED but now has balance, revert to ACTIVE or COMPLETED
      if (source.status === WALLET_SOURCE_STATUS.REDEEMED && newCurrentBalance > 0.001) {
        if (progress >= 1) {
          newStatus = WALLET_SOURCE_STATUS.COMPLETED
          console.log(`🔄 RESTORATION: Source ${source.id} - Reverting from REDEEMED to COMPLETED`)
        } else {
          newStatus = WALLET_SOURCE_STATUS.ACTIVE
          console.log(`🔄 RESTORATION: Source ${source.id} - Reverting from REDEEMED to ACTIVE`)
        }
      }

      // Update the source
      await source.update({
        currentBalance: Number(newCurrentBalance) || 0,
        redeemableAmount: Number(newRedeemableAmount) || 0,
        status: newStatus
      }, { transaction })

      console.log(`🔄 RESTORATION: Source ${source.id} updated - currentBalance: ${newCurrentBalance}, redeemableAmount: ${newRedeemableAmount}, status: ${newStatus}`)

      updatedSources.push(source)
      remainingToRestore -= toRestore
    }

    console.log(`🔄 RESTORATION: Remaining after restoration: ${remainingToRestore.toFixed(4)}`)
  }
  // Step 4: Sync wallet.scCoin fields
  const updatedScCoin = await syncWalletSourceToScCoin({ wallet, WalletSourceModel, transaction })
  console.log(`🔄 RESTORATION: Updated scCoin - WSC: ${updatedScCoin.wsc}, BSC: ${updatedScCoin.bsc}`)

  return updatedSources
}
