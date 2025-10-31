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
 * Logic:
 * - PSC: Sum of total initialAmount from all purchase sources (for tracking purchase history)
 * - WSC: Sum of redeemable amount from ALL withdrawable sources (purchases + welcome + referral)
 * - BSC: Sum of redeemable amount from bonus sources (cashback + festive)
 *
 * Note: WSC includes redeemable amounts from purchases because purchased SC is also withdrawable.
 *       PSC is maintained separately to track total purchase volume.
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
    wsc: 0, // Total withdrawable SC (purchases + welcome + referral bonuses)
    bsc: 0  // Bonus SC (cashback + festive bonuses)
  }

  for (const source of walletSources) {
    const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]
    if (!coinField) continue

    // Calculate redeemable amount based on playthrough progress
    let redeemableAmount = 0

    if (source.completedPlaythrough >= source.requiredPlaythrough) {
      // Fully completed playthrough - entire amount is redeemable
      redeemableAmount = source.initialAmount
    } else if (source.completedPlaythrough > 0) {
      // Partial playthrough - proportional redeemable amount
      const progress = source.requiredPlaythrough > 0
        ? source.completedPlaythrough / source.requiredPlaythrough
        : 0
      redeemableAmount = source.initialAmount * progress
    }
    // If completedPlaythrough is 0, redeemableAmount stays 0

    // Add to appropriate totals
    if (source.sourceType === SOURCE_TYPES.DEPOSIT) {
      // Track total purchase amount in PSC
      totals.psc += source.initialAmount
      // Also add redeemable amount to WSC (purchases are withdrawable)
      totals.wsc += redeemableAmount
    } else if (coinField === 'wsc') {
      // Welcome/Referral bonuses - add redeemable to WSC
      totals.wsc += redeemableAmount
    } else if (coinField === 'bsc') {
      // Cashback/Festive bonuses - add redeemable to BSC
      totals.bsc += redeemableAmount
    }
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
 *
 * @param {Object} params
 * @param {Array} params.walletSources - Array of wallet source instances
 * @returns {Object} Breakdown of redeemable amounts
 */
export function calculateRedeemableBreakdown (walletSources) {
  const breakdown = {
    psc: { total: 0, redeemable: 0, locked: 0, progress: 0 },
    wsc: { total: 0, redeemable: 0, locked: 0, progress: 0 },
    bsc: { total: 0, redeemable: 0, locked: 0, progress: 0 }
  }

  for (const source of walletSources) {
    const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]
    if (!coinField) continue

    // Calculate progress for this source
    const progress = source.requiredPlaythrough > 0
      ? source.completedPlaythrough / source.requiredPlaythrough
      : 0

    // Calculate redeemable amount for this source
    let redeemable = 0
    if (source.completedPlaythrough >= source.requiredPlaythrough) {
      redeemable = source.initialAmount
    } else if (source.completedPlaythrough > 0) {
      redeemable = source.initialAmount * progress
    }

    const locked = source.initialAmount - redeemable

    // Aggregate by coin type - IMPORTANT: WSC includes purchases + bonuses
    if (source.sourceType === SOURCE_TYPES.DEPOSIT) {
      // Track total purchase amount in PSC
      breakdown.psc.total += source.initialAmount
      breakdown.psc.redeemable += redeemable
      breakdown.psc.locked += locked

      // Also add redeemable to WSC (purchases are withdrawable)
      breakdown.wsc.total += source.initialAmount
      breakdown.wsc.redeemable += redeemable
      breakdown.wsc.locked += locked
    } else if (coinField === 'wsc') {
      // Welcome/Referral bonuses - add to WSC
      breakdown.wsc.total += source.initialAmount
      breakdown.wsc.redeemable += redeemable
      breakdown.wsc.locked += locked
    } else if (coinField === 'bsc') {
      // Cashback/Festive bonuses - add to BSC
      breakdown.bsc.total += source.initialAmount
      breakdown.bsc.redeemable += redeemable
      breakdown.bsc.locked += locked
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
