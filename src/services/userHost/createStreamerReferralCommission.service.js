import { plus } from 'number-precision'
import {
  STREAMER_REFERRAL_COMMISSIONS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  PAYMENT_METHODS,
  REFERRAL_COMMISSION_TYPE,
  REFERRAL_COMMISSION_STATUS
} from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

/**
 * Service to distribute 3-tier streaming referral commissions
 * Level 1 (Direct Referrer): 5% of streamer's compensation
 * Level 2 (Referrer's Referrer): 3% of streamer's compensation
 * Level 3 (Referrer's Referrer's Referrer): 1% of streamer's compensation
 *
 * @export
 * @class CreateStreamerReferralCommissionService
 * @extends {ServiceBase}
 */
export default class CreateStreamerReferralCommissionService extends ServiceBase {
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
      streamerId, // The user who streamed and earned compensation
      compensationAmount, // The amount streamer earned (host compensation)
      currencyId, // 1 for LiveCash, 2 for BlueChips
      meetingId // The meeting/stream ID for reference
    } = this.args

    // === Step 1: Validate arguments ===
    if (!streamerId || !compensationAmount || !currencyId) {
      console.log('❌ Missing required parameters for streamer referral commission')
      return { success: false, message: 'Missing required parameters' }
    }

    if (compensationAmount <= 0) {
      console.log('⚠️ Compensation amount is zero or negative, skipping referral commission')
      return { success: false, message: 'Invalid compensation amount' }
    }

    // === Step 2: Find the streamer and their referrer chain ===
    const streamer = await UserModel.findOne({
      where: { id: streamerId },
      attributes: ['id', 'userName', 'referrerCode'],
      transaction: sequelizeTransaction
    })

    if (!streamer || !streamer.referrerCode) {
      console.log('⚠️ Streamer has no referrer, skipping referral commission')
      return { success: false, message: 'No referrer found for streamer' }
    }

    // === Step 3: Build referrer chain (up to 3 levels) ===
    const referrerChain = []
    let currentReferrerCode = streamer.referrerCode

    for (let level = 1; level <= 3; level++) {
      if (!currentReferrerCode) break

      const referrer = await UserModel.findOne({
        where: { userName: currentReferrerCode },
        attributes: ['id', 'userName', 'referrerCode'],
        include: [{ model: WalletModel, as: 'wallets', where: { currencyId: currencyId === 1 ? 3 : currencyId } }],
        transaction: sequelizeTransaction
      })

      if (!referrer) {
        console.log(`⚠️ Level ${level} referrer not found (username: ${currentReferrerCode})`)
        break
      }

      referrerChain.push({
        level,
        user: referrer,
        wallet: referrer.wallets?.[0]
      })

      // Move to next level
      currentReferrerCode = referrer.referrerCode
    }

    if (referrerChain.length === 0) {
      console.log('⚠️ No valid referrers found in chain')
      return { success: false, message: 'No valid referrers found' }
    }

    // === Step 4: Calculate and distribute commissions ===
    const commissionRates = {
      1: STREAMER_REFERRAL_COMMISSIONS.LEVEL_1,
      2: STREAMER_REFERRAL_COMMISSIONS.LEVEL_2,
      3: STREAMER_REFERRAL_COMMISSIONS.LEVEL_3
    }

    const distributedCommissions = []

    for (const { level, user, wallet } of referrerChain) {
      const commissionRate = commissionRates[level] / 100
      const commissionAmount = Math.round(compensationAmount * commissionRate * 100) / 100

      if (!wallet) {
        console.log(`⚠️ Level ${level} referrer (${user.userName}) has no wallet for currency ${currencyId}`)
        continue
      }

      // Credit wallet
      wallet.amount = plus(wallet.amount, commissionAmount)
      await wallet.save({ transaction: sequelizeTransaction })

      // Create payment transaction record
      try {
        const paymentTxn = await PaymentTransactionModel.create(
          {
            actioneeType: USER_TYPES.USER,
            actioneeId: user.id,
            amount: commissionAmount,
            status: TRANSACTION_STATUS.PAID,
            transactionType: TRANSACTION_TYPES.STREAMER_REFERRAL_COMMISSION,
            targetWalletId: wallet.id,
            currencyId: currencyId === 1 ? 3 : currencyId,
            paymentMethod: PAYMENT_METHODS.SYSTEM,
            isSuccess: true,
            moreDetails: {
              streamerId,
              streamerUsername: streamer.userName,
              level,
              commissionRate: commissionRates[level],
              compensationAmount,
              meetingId
            },
            comments: `Level ${level} streaming referral commission (${commissionRates[level]}%) from streamer ${streamer.userName} (compensation: ${compensationAmount})`
          },
          { transaction: sequelizeTransaction }
        )
        console.log(`✅ Level ${level} PaymentTransaction created: ${paymentTxn.id}`)
      } catch (error) {
        console.error(`❌ Error creating PaymentTransaction for level ${level}:`, error)
      }

      // Update or create referral commission record
      try {
        // Try to find existing record
        // const existingCommission = await ReferralCommissionModel.findOne({
        //   where: {
        //     referrerId: user.id,
        //     referredUserId: streamerId
        //   },
        //   transaction: sequelizeTransaction
        // })

        // if (existingCommission) {
        //   // Update existing record by adding to the commission amount
        //   existingCommission.commissionAmount = plus(existingCommission.commissionAmount, commissionAmount)
        //   existingCommission.commissionType = REFERRAL_COMMISSION_TYPE.STREAMER_DEPOSIT
        //   existingCommission.status = REFERRAL_COMMISSION_STATUS.CREDITED
        //   existingCommission.creditedAt = new Date()
        //   await existingCommission.save({ transaction: sequelizeTransaction })
        //   console.log(`✅ Level ${level} ReferralCommission record updated (total: ${existingCommission.commissionAmount})`)
        // } else {
          // Create new record
          await ReferralCommissionModel.create(
            {
              referrerId: user.id,
              referredUserId: streamerId,
              commissionType: REFERRAL_COMMISSION_TYPE.STREAMER_DEPOSIT,
              commissionPercentage: commissionRates[level],
              commissionAmount,
              status: REFERRAL_COMMISSION_STATUS.CREDITED,
              creditedAt: new Date()
            },
            { transaction: sequelizeTransaction }
          )
        //   console.log(`✅ Level ${level} ReferralCommission record created`)
        // }
      } catch (error) {
        console.log(`⚠️ Error managing ReferralCommission record for level ${level}:`, error.message)
      }

      // Emit wallet balance update
      WalletEmitter.emitUserWalletBalance(wallet.toJSON(), user.id)

      distributedCommissions.push({
        level,
        referrerId: user.id,
        referrerUsername: user.userName,
        commissionAmount,
        commissionRate: commissionRates[level]
      })

      console.log(`💰 Level ${level} commission: ${commissionAmount} (${commissionRates[level]}%) credited to ${user.userName}`)
    }

    return {
      success: true,
      message: 'Streaming referral commissions distributed successfully',
      data: {
        streamerId,
        streamerUsername: streamer.userName,
        compensationAmount,
        currencyId,
        distributedCommissions
      }
    }
  }
}
