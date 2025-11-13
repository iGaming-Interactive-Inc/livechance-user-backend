import ServiceBase from '../../libs/serviceBase'
import { REFERRAL_COMMISSIONS, TRANSACTION_TYPES } from '../../libs/constants'
import { times, round, plus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

export default class CreateReferralCommissionService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        WalletSource: WalletSourceModel,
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
    console.log('✌️this.args --->', this.args)

    // === Step 1: Validate args ===
    if (!referredUserId || !amount) {
      throw new Error('Missing required parameters: referredUserId or amount')
    }

    // === Step 2: Check referred user's total deposits ===
    const totalDeposits = await WalletSourceModel.sum('initialAmount', {
      where: {
        userId: referredUserId,
        sourceType: 'deposit'
      },
      transaction: sequelizeTransaction
    })
    console.log('✌️referredUserId --->', referredUserId)

    console.log('✌️ totalDeposits --->', totalDeposits)

    if (!totalDeposits || totalDeposits >= 1000) {
      return {
        success: false,
        message: 'Deposit threshold exceeded — no referral commission applicable.'
      }
    }

    // === Step 3: Find referred user and referrer ===
    const referredUser = await UserModel.findOne({
      where: { id: referredUserId },
      attributes: ['id', 'referrerCode']
    })
    console.log('✌️ referredUser --->', referredUser)

    if (!referredUser || !referredUser.referrerCode === null) {
      console.log('✌️No referrer found for this user.')
      return { success: false, message: 'No referrer found for this user.' }
    }

    const referrerUser = await UserModel.findOne({
      where: { userName: referredUser.referrerCode },
      include: [{ model: WalletModel, as: 'wallets' }],
      transaction: sequelizeTransaction
    })
    console.log('✌️referrerUser --->', referrerUser)

    if (!referrerUser) {
      console.log('✌️Referrer user not found.')
      return { success: false, message: 'Referrer user not found.' }
    }

    // === Step 4: Calculate commission ===
    const commissionRate = REFERRAL_COMMISSIONS.DEPOSIT / 100
    const commissionAmount = round(times(amount, commissionRate), 2)
    console.log('✌️ commissionAmount --->', commissionAmount)

    // === Step 5: Get referrer wallet ===
    const referrerWallet = referrerUser.wallets?.[0]
    if (!referrerWallet) {
      return { success: false, message: 'Referrer wallet not found.' }
    }

    // === Step 6: Credit wallet ===
    referrerWallet.amount = plus(referrerWallet.amount, commissionAmount)
    await referrerWallet.save({ transaction: sequelizeTransaction })
    console.log('✌️ referrerWallet after credit --->', referrerWallet)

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
          status: 'SUCCESS',
          isSuccess: true,
          currencyId: 1, // assuming SC or main currency ID
          comments: `Referral commission from user ID ${referredUserId}`,
          moreDetails: { eventType, transactionId, walletSourceId }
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
          commissionType: 'deposit',
          commissionPercentage: commissionRate * 100,
          commissionAmount,
          transactionId,
          walletSourceId,
          status: 'credited'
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
