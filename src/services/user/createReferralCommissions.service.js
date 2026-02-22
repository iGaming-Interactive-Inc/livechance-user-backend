import { plus } from 'number-precision'
import { col, fn } from 'sequelize'
import { REFERRAL_COMMISSION_STATUS, REFERRAL_COMMISSION_TYPE, REFERRAL_COMMISSIONS, TRANSACTION_STATUS, TRANSACTION_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

export default class CreateReferralCommissionService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        ReferralCommission: ReferralCommissionModel,
        Wallet: WalletModel,
        PaymentTransaction: PaymentTransactionModel
      },
      sequelizeTransaction
    } = this.context

    const {
      eventType, // 'deposit' | 'wager' | 'bonus'
      referredUserId, // user who triggered the event
      amount, // qualifying transaction amount
      transactionId = null,
      walletSourceId = null
    } = this.args

    // === Step 1: Validate args ===
    if (!referredUserId || !amount) {
      throw new Error('Missing required parameters: referredUserId or amount')
    }

    // === Step 2: Check referred user's existing total deposits ===
    // Query actual PAID deposits from PaymentTransaction (not WalletSource)
    const existingDepositsResult = await PaymentTransactionModel.findOne({
      where: {
        actioneeId: referredUserId,
        status: TRANSACTION_STATUS.PAID,
        transactionType: TRANSACTION_TYPES.DEPOSIT,
        receivedCurrency: 'SC'
      },
      attributes: [
        [fn('SUM', col('charged_amount')), 'totalAmount']
      ],
      raw: true,
      transaction: sequelizeTransaction
    })

    const existingDeposits = existingDepositsResult?.totalAmount - amount || 0

    // If existing deposits already at or exceed $1000, no commission
    if (existingDeposits >= 1000) {
      return {
        success: false,
        message: 'Referral commission threshold already exceeded — no commission applicable.'
      }
    }

    // Calculate commission-eligible amount (up to $1000 limit)
    const totalDepositsAfterCurrent = existingDeposits
    const commissionEligibleAmount = totalDepositsAfterCurrent > 1000
      ? 1000 - existingDeposits // Only commission on amount up to $1000
      : amount // Commission on full amount if under $1000

    // === Step 3: Find referred user and referrer ===
    const referredUser = await UserModel.findOne({
      where: { id: referredUserId },
      attributes: ['id', 'referrerCode']
    })

    if (!referredUser || !referredUser.referrerCode === null) {
      return { success: false, message: 'No referrer found for this user.' }
    }

    const referrerUser = await UserModel.findOne({
      where: { userName: referredUser.referrerCode },
      include: [{ model: WalletModel, as: 'wallets' }],
      transaction: sequelizeTransaction
    })

    if (!referrerUser) {
      return { success: false, message: 'Referrer user not found.' }
    }

    // === Step 4: Calculate commission ===
    const commissionRate = REFERRAL_COMMISSIONS.DEPOSIT / 100
    // Use proper rounding: multiply commission eligible amount by rate, then round to 2 decimals
    const commissionAmount = Math.round(commissionEligibleAmount * commissionRate * 100) / 100

    // === Step 5: Get referrer wallet ===
    const referrerWallet = referrerUser.wallets?.[0]
    if (!referrerWallet) {
      return { success: false, message: 'Referrer wallet not found.' }
    }

    // === Step 6: Credit wallet ===
    referrerWallet.amount = plus(referrerWallet.amount, commissionAmount)
    await referrerWallet.save({ transaction: sequelizeTransaction })

    // === Step 7: Create payment transaction record (safe wrapped) ===
    try {
      const paymentTxn = await PaymentTransactionModel.create(
        {
          actioneeType: 'USER',
          actioneeId: referrerUser.id,
          amount: commissionAmount,
          convertedAmount: commissionAmount,
          targetWalletId: referrerWallet.id,
          primaryWalletId: referrerWallet.id,
          transactionType: TRANSACTION_TYPES.REFERRAL_COMMISSION,
          status: TRANSACTION_STATUS.PAID,
          isSuccess: true,
          currencyId: 1, // assuming SC or main currency ID
          comments: `Referral commission from user ID ${referredUserId}`,
          moreDetails: { eventType, transactionId, walletSourceId, referredUserId }
        },
        { transaction: sequelizeTransaction }
      )
      console.log('💰 Created PaymentTransaction --->', paymentTxn.id)
    } catch (error) {
      console.log('❌ Error while creating PaymentTransaction:', error)
    }

    // === Step 8: Log in referral_commissions table (safe wrapped) ===
    try {
      await ReferralCommissionModel.create(
        {
          referrerId: referrerUser.id,
          referredUserId,
          commissionType: REFERRAL_COMMISSION_TYPE.DEPOSIT,
          commissionPercentage: commissionRate * 100,
          commissionAmount,
          transactionId,
          walletSourceId,
          status: REFERRAL_COMMISSION_STATUS.CREDITED
        },
        { transaction: sequelizeTransaction }
      )
    } catch (error) {
      console.log('❌ Error while creating referral commission record:', error)
    }

    // === Step 9: Emit updated wallet balance to frontend ===
    WalletEmitter.emitUserWalletBalance(referrerWallet.toJSON(), referrerUser.id)

    return {
      success: true,
      message: 'Referral commission credited successfully.',
      data: {
        referrerId: referrerUser.id,
        referredUserId,
        commissionAmount,
        eventType
      }
    }
  }
}
