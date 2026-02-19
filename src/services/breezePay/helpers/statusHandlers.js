import { Op } from 'sequelize'
import axios from 'axios'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS, EMAIL_TEMPLATE_CATEGORY } from '../../../libs/constants'
import { restoreToWalletSources, deductFromWalletSources } from '../../../helpers/walletSync.helper'
import { safeAdd } from './balanceManager'
import { publishWithdrawalEvent } from './iBankrollPublisher'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CalculateRedeemableBalanceService from '../../redemption/calculateRedeemableBalance.service'

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function emitWallet (walletInfo, { closePayoutPage = false } = {}) {
  const payload = { ...walletInfo.toJSON() }
  if (closePayoutPage) payload.closePayoutPage = true
  WalletEmitter.emitUserWalletBalance(payload, walletInfo.ownerId)
}

/**
 * Restore balance that was deducted.
 * Shared by REFUNDED, CANCELLED, and EXPIRED handlers.
 */
async function restoreBalance (ctx) {
  const {
    transaction, walletInfo, withdrawAmount, WalletSourceModel, sequelizeTransaction
  } = ctx

  const deductionBreakdown = transaction.moreDetails?.deductionBreakdown || null

  const walletSources = await WalletSourceModel.findAll({
    where: {
      walletId: walletInfo.id,
      status: {
        [Op.in]: [
          WALLET_SOURCE_STATUS.ACTIVE,
          WALLET_SOURCE_STATUS.COMPLETED,
          WALLET_SOURCE_STATUS.REDEEMED
        ]
      }
    },
    lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
    transaction: sequelizeTransaction
  })

  try {
    await restoreToWalletSources({
      amount: withdrawAmount,
      walletSources,
      wallet: walletInfo,
      WalletSourceModel,
      transaction: sequelizeTransaction,
      deductionBreakdown
    })
    await walletInfo.reload({ transaction: sequelizeTransaction })
    console.log(`Restored ${withdrawAmount} SC to user ${transaction.actioneeId}. New balance: ${walletInfo.amount}`)
  } catch (err) {
    console.error(`Restoration failed: ${err.message} — falling back to simple addition`)
    walletInfo.amount = safeAdd(walletInfo.amount, withdrawAmount)
    await walletInfo.save({ transaction: sequelizeTransaction })
  }
}

/**
 * Check if balance was deducted (at creation or at processing)
 */
function wasBalanceDeducted (transaction) {
  return transaction.moreDetails?.balanceDeducted === true ||
    transaction.moreDetails?.balanceDeductedAtProcessing === true
}

/**
 * Build Breeze API headers for release/cancel calls
 */
function getBreezeHeaders (ctx) {
  const { breezeApiKey } = ctx
  return {
    'Content-Type': 'application/json',
    Authorization: `Basic ${Buffer.from(breezeApiKey + ':').toString('base64')}`
  }
}

// ---------------------------------------------------------------------------
// Per-status handlers
// ---------------------------------------------------------------------------

export async function handleCreated (ctx) {
  const { transaction, sequelizeTransaction, walletInfo, userId, withdrawAmount, pageId, publishCurrency } = ctx

  transaction.status = TRANSACTION_STATUS.CREATED
  transaction.comments = 'Payout page created.'
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'CREATED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { balance_deducted: false }
  })

  emitWallet(walletInfo)
  return { status: 200, message: 'Payout page created.' }
}

export async function handlePending (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, pendingStatus,
    WalletSourceModel, serviceContext,
    breezeApiUrl, breezeApiKey, breezeLiveMode
  } = ctx

  // --- PENDING_MERCHANT_RELEASE: deduct balance and auto-release or wait for admin ---
  if (pendingStatus === 'PENDING_MERCHANT_RELEASE') {
    return await handleMerchantRelease(ctx)
  }

  // --- Other pending sub-statuses: just update status ---
  transaction.status = TRANSACTION_STATUS.PENDING

  const subStatusMessages = {
    PENDING_USER_CONFIRMATION: 'Waiting for customer to provide payout method and details',
    PENDING_USER_ONBOARDING: 'Waiting for customer to complete KYC verification',
    PENDING_INTERNAL_REVIEW: 'Waiting for internal checks to be completed'
  }
  transaction.comments = subStatusMessages[pendingStatus] || 'The withdrawal is pending'
  transaction.moreDetails = {
    ...transaction.moreDetails,
    pendingSubStatus: pendingStatus
  }
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'PENDING', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { pending_status: pendingStatus }
  })

  emitWallet(walletInfo)
  return { status: 200, message: 'Transaction is pending.', pendingStatus }
}

/**
 * Handle PENDING_MERCHANT_RELEASE — deduct balance, then auto-release or wait for admin
 */
async function handleMerchantRelease (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency,
    WalletSourceModel, serviceContext,
    breezeApiUrl, breezeApiKey, breezeLiveMode
  } = ctx

  // Idempotency: if balance was already deducted, this is a duplicate webhook — acknowledge and skip
  if (transaction.moreDetails?.balanceDeducted) {
    console.log(`Balance already deducted for txn ${transaction.transactionId} — ignoring duplicate PENDING_MERCHANT_RELEASE`)
    return { status: 200, message: 'Already processed.' }
  }

  const siteReleaseMode = transaction.moreDetails?.siteReleaseMode || 'MANUAL'

  // ---- 1. Deduct balance ----
  const walletSources = await WalletSourceModel.findAll({
    where: {
      walletId: walletInfo.id,
      status: { [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED] }
    },
    lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
    transaction: sequelizeTransaction
  })

  // Check if wallet has sufficient balance
  if (walletInfo.amount < withdrawAmount) {
    console.log(`Insufficient balance at PENDING_MERCHANT_RELEASE for user ${userId}. Balance: ${walletInfo.amount}, Required: ${withdrawAmount}. Auto-cancelling on Breeze.`)

    // Cancel on Breeze
    try {
      await axios.post(
        `${breezeApiUrl}/payout_pages/${pageId}/cancel?livemode=${breezeLiveMode}`,
        {},
        { headers: getBreezeHeaders(ctx), timeout: 10000 }
      )
    } catch (cancelErr) {
      console.error(`Failed to cancel Breeze payout ${pageId}: ${cancelErr.response?.data || cancelErr.message}`)
    }

    transaction.status = TRANSACTION_STATUS.CANCELLED
    transaction.comments = 'Insufficient balance when user completed Breeze process. Auto-cancelled.'
    await transaction.save({ transaction: sequelizeTransaction })

    await publishWithdrawalEvent({
      transaction, userId, status: 'CANCELLED', amount: withdrawAmount,
      currency: publishCurrency, pageId,
      metadata: { reason: 'insufficient_balance_at_release', balance_never_deducted: true }
    })

    emitWallet(walletInfo, { closePayoutPage: true })
    return { status: 200, message: 'Insufficient balance. Payout cancelled.' }
  }

  // Calculate redemption data for proper source deduction
  const { result: redemptionData, successful: redemptionSuccess } =
    await CalculateRedeemableBalanceService.execute({ userId }, serviceContext)

  let deductionBreakdown = []
  if (redemptionSuccess && walletSources.length > 0) {
    try {
      const result = await deductFromWalletSources({
        amount: withdrawAmount,
        walletSources,
        wallet: walletInfo,
        WalletSourceModel,
        transaction: sequelizeTransaction,
        redemptionData: redemptionData
      })
      deductionBreakdown = result.deductionBreakdown || []
    } catch (deductErr) {
      console.error(`Deduction from wallet sources failed: ${deductErr.message}. Falling back to simple deduction.`)
      walletInfo.amount = Math.max(0, walletInfo.amount - withdrawAmount)
      await walletInfo.save({ transaction: sequelizeTransaction })
    }
  } else {
    // Fallback: simple wallet deduction
    walletInfo.amount = Math.max(0, walletInfo.amount - withdrawAmount)
    await walletInfo.save({ transaction: sequelizeTransaction })
  }

  await walletInfo.reload({ transaction: sequelizeTransaction })

  // ---- 2. Update transaction with deduction info ----
  const updatedMoreDetails = {
    ...transaction.moreDetails,
    pendingSubStatus: 'PENDING_MERCHANT_RELEASE',
    balanceDeducted: true,
    balanceDeductedAtProcessing: true,
    deductionBreakdown,
    deductionTimestamp: new Date().toISOString()
  }
  transaction.moreDetails = updatedMoreDetails

  // ---- 3. Based on site release mode: auto-release or wait for admin ----
  if (siteReleaseMode === 'AUTOMATIC') {
    // Auto-release on Breeze
    try {
      await axios.post(
        `${breezeApiUrl}/payout_pages/${pageId}/release?livemode=${breezeLiveMode}`,
        {},
        { headers: getBreezeHeaders(ctx), timeout: 10000 }
      )

      transaction.status = TRANSACTION_STATUS.PENDING
      transaction.comments = 'Balance deducted. Payout auto-released to Breeze for processing.'
      await transaction.save({ transaction: sequelizeTransaction })

      await publishWithdrawalEvent({
        transaction, userId, status: 'PENDING', amount: withdrawAmount,
        currency: publishCurrency, pageId,
        metadata: {
          pending_status: 'PENDING_MERCHANT_RELEASE',
          balance_deducted: true,
          auto_released: true,
          site_release_mode: 'AUTOMATIC'
        }
      })
    } catch (releaseErr) {
      console.error(`Auto-release failed for payout ${pageId}: ${releaseErr.response?.data || releaseErr.message}`)

      // Rollback: restore balance since release failed
      await restoreBalance(ctx)
      transaction.moreDetails = {
        ...transaction.moreDetails,
        balanceDeducted: false,
        balanceDeductedAtProcessing: false
      }
      transaction.status = TRANSACTION_STATUS.CANCELLED
      transaction.comments = 'Auto-release to Breeze failed. Balance restored.'
      await transaction.save({ transaction: sequelizeTransaction })

      // Cancel on Breeze
      try {
        await axios.post(
          `${breezeApiUrl}/payout_pages/${pageId}/cancel?livemode=${breezeLiveMode}`,
          {},
          { headers: getBreezeHeaders(ctx), timeout: 10000 }
        )
      } catch (cancelErr) {
        console.error(`Failed to cancel Breeze payout after release failure: ${cancelErr.message}`)
      }

      await publishWithdrawalEvent({
        transaction, userId, status: 'CANCELLED', amount: withdrawAmount,
        currency: publishCurrency, pageId,
        metadata: { reason: 'auto_release_failed', balance_restored: true }
      })
    }
  } else {
    // MANUAL mode: wait for admin approval
    transaction.status = TRANSACTION_STATUS.PENDING
    transaction.comments = 'Balance deducted. Awaiting admin approval to release payout.'
    await transaction.save({ transaction: sequelizeTransaction })

    await publishWithdrawalEvent({
      transaction, userId, status: 'PENDING', amount: withdrawAmount,
      currency: publishCurrency, pageId,
      metadata: {
        pending_status: 'PENDING_MERCHANT_RELEASE',
        balance_deducted: true,
        awaiting_admin_approval: true,
        site_release_mode: 'MANUAL'
      }
    })
  }

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: 'Merchant release processed.', pendingStatus: 'PENDING_MERCHANT_RELEASE' }
}

export async function handleProcessing (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  transaction.status = TRANSACTION_STATUS.PROCESSING
  transaction.comments = 'Breeze is processing the payout.'
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'PROCESSING', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { balance_deducted: wasBalanceDeducted(transaction) }
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_INITIATED)

  return { status: 200, message: 'Transaction is processing.' }
}

export async function handleProcessed (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  transaction.status = TRANSACTION_STATUS.COMPLETED
  transaction.isSuccess = true
  transaction.comments = 'Funds successfully sent to customer.'
  await transaction.save({ transaction: sequelizeTransaction })

  await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_SUCCESS)

  await publishWithdrawalEvent({
    transaction, userId, status: 'PROCESSED', amount: withdrawAmount,
    currency: publishCurrency, pageId
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: 'Transaction completed successfully.' }
}

export async function handleRefunded (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  const deducted = wasBalanceDeducted(transaction)

  transaction.status = TRANSACTION_STATUS.REFUNDED

  if (deducted) {
    transaction.comments = 'Funds rejected by provider. Balance restored to wallet.'
    await restoreBalance(ctx)
  } else {
    transaction.comments = 'Funds rejected by provider. Balance was never deducted.'
  }

  await transaction.save({ transaction: sequelizeTransaction })
  await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_FAILED)

  await publishWithdrawalEvent({
    transaction, userId, status: 'REFUNDED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: deducted
      ? { restored_amount: withdrawAmount, new_balance: walletInfo.amount }
      : { balance_never_deducted: true }
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: deducted ? 'Transaction refunded. Balance restored.' : 'Transaction refunded.' }
}

export async function handleCancelled (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  const deducted = wasBalanceDeducted(transaction)

  transaction.status = TRANSACTION_STATUS.CANCELLED

  if (deducted) {
    transaction.comments = 'Payout cancelled. Balance restored to wallet.'
    await restoreBalance(ctx)
  } else {
    transaction.comments = 'Payout cancelled. Balance was never deducted.'
  }

  await transaction.save({ transaction: sequelizeTransaction })
  await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_REJECTED)

  await publishWithdrawalEvent({
    transaction, userId, status: 'CANCELLED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: deducted
      ? { restored_amount: withdrawAmount, new_balance: walletInfo.amount }
      : { balance_never_deducted: true }
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: deducted ? 'Transaction cancelled. Balance restored.' : 'Transaction cancelled.' }
}

export async function handleExpired (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  const deducted = wasBalanceDeducted(transaction)

  transaction.status = TRANSACTION_STATUS.EXPIRED

  if (deducted) {
    transaction.comments = 'Payout page expired. Balance restored to wallet.'
    await restoreBalance(ctx)
  } else {
    transaction.comments = 'Payout page expired before customer completed action.'
  }

  await transaction.save({ transaction: sequelizeTransaction })

  if (deducted) {
    await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_REJECTED)
  }

  await publishWithdrawalEvent({
    transaction, userId, status: 'EXPIRED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: deducted
      ? { restored_amount: withdrawAmount, new_balance: walletInfo.amount }
      : { balance_never_deducted: true }
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: deducted ? 'Transaction expired. Balance restored.' : 'Transaction expired.' }
}

export async function handleRejected (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  const deducted = wasBalanceDeducted(transaction)

  transaction.status = TRANSACTION_STATUS.CANCELLED

  if (deducted) {
    transaction.comments = 'Payout rejected by Breeze risk checks. Balance restored to wallet.'
    await restoreBalance(ctx)
  } else {
    transaction.comments = 'Payout rejected by Breeze risk checks. Balance was never deducted.'
  }

  await transaction.save({ transaction: sequelizeTransaction })
  await sendRedemptionEmail(EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_REJECTED)

  await publishWithdrawalEvent({
    transaction, userId, status: 'REJECTED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: deducted
      ? { restored_amount: withdrawAmount, new_balance: walletInfo.amount }
      : { balance_never_deducted: true, reason: 'breeze_risk_check_failed' }
  })

  emitWallet(walletInfo, { closePayoutPage: true })
  return { status: 200, message: deducted ? 'Transaction rejected. Balance restored.' : 'Transaction rejected by risk checks.' }
}
