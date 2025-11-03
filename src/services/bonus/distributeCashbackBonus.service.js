import ServiceBase from '../../libs/serviceBase'
import {
  SOURCE_TYPES,
  TURNAROUND_MULTIPLIERS,
  WALLET_SOURCE_STATUS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  PAYMENT_METHODS,
  BONUS_TYPES
} from '../../libs/constants'
import { plus, times } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import ajv from '../../libs/ajv'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'

const schema = {
  type: 'object',
  properties: {
    userId: { type: 'number' },
    amount: { type: 'number', minimum: 0 },
    bonusId: { type: ['number', 'null'] }
  },
  required: ['userId', 'amount']
}

const constraints = ajv.compile(schema)

/**
 * Service to distribute cashback bonus with 5x turnaround
 * @export
 * @class DistributeCashbackBonusService
 * @extends {ServiceBase}
 */
export default class DistributeCashbackBonusService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        PaymentTransaction: PaymentTransactionModel,
        Bonus: BonusModel
      },
      sequelizeTransaction
    } = this.context

    const { userId, amount, bonusId } = this.args

    if (amount <= 0) {
      return this.addError('InvalidAmountErrorType', 'Cashback amount must be greater than 0')
    }

    // Get user's SC wallet
    const scWallet = await WalletModel.findOne({
      where: { ownerId: userId, primary: false },
      include: [{
        model: CurrencyModel,
        as: 'currency',
        where: { code: 'SC' }
      }],
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })

    if (!scWallet) {
      return this.addError('WalletNotFoundErrorType', 'SC wallet not found')
    }

    // Get cashback bonus configuration if bonusId provided
    let bonus = null
    let expiryDays = 30 // Default 30 days

    if (!bonusId) {
      bonus = await BonusModel.findOne({
        where: { bonusType: BONUS_TYPES.FESTIVE }
      })
    } else {
      bonus = await BonusModel.findOne({
        where: { id: bonusId, bonusType: BONUS_TYPES.CASHBACK },
        transaction: sequelizeTransaction
      })
    }

    if (bonus && bonus.daysToClear) {
      expiryDays = bonus.daysToClear
    }

    // Update wallet balance
    scWallet.amount = plus(scWallet.amount, amount)
    scWallet.bonusBalance = plus(scWallet.bonusBalance || 0, amount)
    await scWallet.save({ transaction: sequelizeTransaction })

    // Create transaction record
    const transaction = await PaymentTransactionModel.create({
      actioneeType: USER_TYPES.USER,
      actioneeId: userId,
      amount,
      status: TRANSACTION_STATUS.PAID,
      transactionType: TRANSACTION_TYPES.BONUS_DEPOSIT,
      targetWalletId: scWallet.walletId,
      currencyId: scWallet.currencyId,
      paymentMethod: PAYMENT_METHODS.BONUS,
      isSuccess: true,
      moreDetails: {
        bonusType: BONUS_TYPES.CASHBACK,
        sourceType: SOURCE_TYPES.CASHBACK,
        turnaroundMultiplier: bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.CASHBACK
      }
    }, {
      transaction: sequelizeTransaction
    })

    // Create WalletSource with 5x turnaround for cashback
    // Expiration is optional - only set if expiryDays is provided
    let expiresAt = null
    if (expiryDays && expiryDays > 0) {
      expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + expiryDays)
    }

    const walletSource = await WalletSourceModel.create({
      userId,
      walletId: scWallet.id,
      sourceType: SOURCE_TYPES.CASHBACK,
      initialAmount: amount,
      currentBalance: amount, // Initialize currentBalance with initial amount
      turnaroundMultiplier: bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.CASHBACK,
      requiredPlaythrough: times(amount, bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.CASHBACK),
      completedPlaythrough: 0,
      redeemableAmount: 0,
      status: WALLET_SOURCE_STATUS.ACTIVE,
      bonusId: bonusId || null,
      transactionId: transaction.transactionId,
      expiresAt
    }, {
      transaction: sequelizeTransaction
    })

    // Sync wallet.scCoin fields with wallet_sources
    await syncWalletSourceToScCoin({
      wallet: scWallet,
      WalletSourceModel,
      transaction: sequelizeTransaction
    })

    // Emit wallet update (includes updated scCoin fields)
    WalletEmitter.emitUserWalletBalance(scWallet?.toJSON(), userId)

    return {
      walletSourceId: walletSource.id,
      transactionId: transaction.transactionId,
      cashbackAmount: amount,
      turnaroundMultiplier: bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.CASHBACK,
      requiredPlaythrough: walletSource.requiredPlaythrough,
      expiresAt: expiresAt || null,
      scCoin: scWallet.scCoin, // Return updated scCoin breakdown
      message: `Cashback bonus of ${amount} SC distributed successfully. Requires ${walletSource.requiredPlaythrough} SC gameplay to redeem.${expiresAt ? ` Expires on ${expiresAt.toISOString()}.` : ''}`
    }
  }
}
