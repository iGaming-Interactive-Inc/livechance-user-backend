import { Op } from 'sequelize'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS, EMAIL_TEMPLATE_CATEGORY } from '../../../libs/constants'
import { restoreToWalletSources } from '../../../helpers/walletSync.helper'
import { safeAdd } from './balanceManager'
import { publishWithdrawalEvent } from './iBankrollPublisher'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function emitWallet (walletInfo, { closePayoutPage = false } = {}) {
  const payload = { ...walletInfo.toJSON() }
  if (closePayoutPage) payload.closePayoutPage = true
  WalletEmitter.emitUserWalletBalance(payload, walletInfo.ownerId)
}

/**
 * Restore balance that was deducted at creation time.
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
 * Check if balance was deducted (at creation or at processing for old transactions)
 */
function wasBalanceDeducted (transaction) {
  return transaction.moreDetails?.balanceDeducted === true ||
    transaction.moreDetails?.balanceDeductedAtProcessing === true
}

// ---------------------------------------------------------------------------
// Per-status handlers
// ---------------------------------------------------------------------------

export async function handleCreated (ctx) {
  const { transaction, sequelizeTransaction, walletInfo, userId, withdrawAmount, pageId, publishCurrency } = ctx

  // Balance is already deducted at creation — just acknowledge
  transaction.status = TRANSACTION_STATUS.CREATED
  transaction.comments = 'Payout page created. Balance already deducted.'
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'CREATED', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { balance_deducted_at_creation: true }
  })

  emitWallet(walletInfo)
  return { status: 200, message: 'Payout page created.' }
}

export async function handlePending (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, pendingStatus
  } = ctx

  transaction.status = TRANSACTION_STATUS.PENDING

  const subStatusMessages = {
    PENDING_USER_CONFIRMATION: 'Waiting for customer to provide payout method and details',
    PENDING_USER_ONBOARDING: 'Waiting for customer to complete KYC verification',
    PENDING_INTERNAL_REVIEW: 'Waiting for internal checks to be completed',
    PENDING_MERCHANT_RELEASE: 'Waiting for merchant to release the payout'
  }
  transaction.comments = subStatusMessages[pendingStatus] || 'The withdrawal is pending'
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'PENDING', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { pending_status: pendingStatus }
  })

  emitWallet(walletInfo)
  return { status: 200, message: 'Transaction is pending.', pendingStatus }
}

export async function handleProcessing (ctx) {
  const {
    transaction, sequelizeTransaction, walletInfo,
    userId, withdrawAmount, pageId, publishCurrency, sendRedemptionEmail
  } = ctx

  // Balance was already deducted at creation — just update status
  transaction.status = TRANSACTION_STATUS.PROCESSING
  transaction.comments = 'Breeze is processing the payout.'
  await transaction.save({ transaction: sequelizeTransaction })

  await publishWithdrawalEvent({
    transaction, userId, status: 'PROCESSING', amount: withdrawAmount,
    currency: publishCurrency, pageId,
    metadata: { balance_deducted_at_creation: true }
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
