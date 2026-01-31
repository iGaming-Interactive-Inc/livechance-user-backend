import { divide, plus, times } from 'number-precision'
import { syncWalletSourceToScCoin } from '../../helpers/walletSync.helper'
import ajv from '../../libs/ajv'
import {
  BONUS_TYPES,
  SOURCE_TYPES,
  TRANSACTION_STATUS,
  TURNAROUND_MULTIPLIERS,
  WALLET_SOURCE_STATUS
} from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import sendSlackNotification from '../betterStack/slackNotifier.service'
import CreateReferralCommissionService from '../user/createReferralCommissions.service'

const schema = {
  type: 'object',
  properties: {
    pageId: { type: 'string' },
    status: { type: ['number', 'null', 'string'] },
    amount: { type: ['number', 'null'] },
    bonusId: { type: ['number', 'null'] }
  },
  required: ['pageId', 'status', 'amount']
}

const constraints = ajv.compile(schema)

/**
 * Service to handle sweep package purchase callback from BreezePay
 * Creates wallet sources for purchased SC with proper turnaround tracking
 * @export
 * @class HandleSweepPackagePurchaseCallbackService
 * @extends {ServiceBase}
 */
export default class HandleSweepPackagePurchaseCallbackService extends ServiceBase {
  get constraints() {
    return constraints
  }

  async run() {
    const {
      dbModels: {
        PaymentTransaction: PaymentTransactionModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        WalletSource: WalletSourceModel,
        Bonus: BonusModel,
        SweepPackage: SweepPackageModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const {
      pageId,
      status,
      amount,
      bonusId
    } = this.args

    try {
      // Find the transaction
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return { status: 404, message: 'Transaction not found' }
      }

      // If already completed, return early
      if (transaction.status === TRANSACTION_STATUS.PAID) {
        return { status: 200, message: 'Transaction already processed' }
      }

      if (status === 'PAID') {
        const userId = transaction.actioneeId
        const packageDetails = transaction.moreDetails || {}
        console.log('====packageDetails====', packageDetails)
        let bonus = null
        // const expiryDays = 30 // Default 30 days

        // Fetch SweepPackage to get amountInUsd for referral commission
        const sweepPackage = await SweepPackageModel.findOne({
          where: { id: packageDetails.packageId },
          transaction: sequelizeTransaction
        })

        if (!sweepPackage) {
          return this.addError('SweepPackageNotFoundError', `Sweep package with ID ${packageDetails.packageId} not found`)
        }

        if (!bonusId) {
          bonus = await BonusModel.findOne({
            where: { bonusType: BONUS_TYPES.DEPOSIT }
          })
        } else {
          bonus = await BonusModel.findOne({
            where: { id: bonusId },
            transaction: sequelizeTransaction
          })
        }

        // Get SC and GC wallets
        const scWallet = await WalletModel.findOne({
          where: { ownerId: userId },
          include: [{
            model: CurrencyModel,
            as: 'currency',
            where: { code: 'SC' }
          }],
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          transaction: sequelizeTransaction
        })

        const gcWallet = await WalletModel.findOne({
          where: { ownerId: userId },
          include: [{
            model: CurrencyModel,
            as: 'currency',
            where: { code: 'GC' }
          }],
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          transaction: sequelizeTransaction
        })

        if (!scWallet || !gcWallet) {
          return this.addError('WalletsNotFoundErrorType', 'SC or GC wallet not found')
        }

        // get user Details
        const user = await UserModel.findOne({
          where: { id: userId },
          transaction: sequelizeTransaction
        })

        // get the environment from when slack notification is sent
        const env = process.env.NODE_ENV || 'development'

        // Calculate amounts
        const baseSweepCoin = parseFloat(packageDetails.sweepCoin) || 0
        const bonusPercentage = parseFloat(packageDetails.bonusPercentage) || 0
        const bonusSweepCoin = times(baseSweepCoin, divide(bonusPercentage, 100))
        const totalSweepCoin = plus(baseSweepCoin, bonusSweepCoin)
        const goldCoin = parseFloat(packageDetails.goldCoin) || 0

        // Update SC wallet
        scWallet.amount = plus(scWallet.amount, totalSweepCoin)
        await scWallet.save({ transaction: sequelizeTransaction })

        // Update GC wallet
        gcWallet.amount = plus(gcWallet.amount, goldCoin)
        await gcWallet.save({ transaction: sequelizeTransaction })

        // Call referral commissions service
        const referralArgs = {
          eventType: 'deposit',
          referredUserId: userId, // The one who made the purchase
          amount: Number(sweepPackage.amountInUsd), // Use actual USD amount from package
          transactionId: transaction.transactionId
        }

        // Create WalletSource for purchased SC (includes base + bonus)
        // All purchased SC requires 1x turnaround as per requirements
        const walletSource = await WalletSourceModel.create({
          userId,
          walletId: scWallet.id,
          sourceType: SOURCE_TYPES.DEPOSIT,
          initialAmount: totalSweepCoin,
          currentBalance: totalSweepCoin, // Initialize currentBalance with initial amount
          turnaroundMultiplier: bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.DEPOSIT,
          requiredPlaythrough: times(totalSweepCoin, bonus?.wageringMultiplier || TURNAROUND_MULTIPLIERS.DEPOSIT),
          completedPlaythrough: 0,
          redeemableAmount: 0,
          status: WALLET_SOURCE_STATUS.ACTIVE,
          transactionId: transaction.transactionId,
          bonusId: bonus.id,
          expiresAt: null // Purchases don't expire
        }, {
          transaction: sequelizeTransaction
        })

        // Update transaction status
        transaction.status = TRANSACTION_STATUS.PAID
        transaction.isSuccess = true
        transaction.moreDetails = {
          ...packageDetails,
          baseSweepCoin,
          bonusSweepCoin,
          totalSweepCoin,
          goldCoin,
          walletSourceId: walletSource.id
        }
        await transaction.save({ transaction: sequelizeTransaction })

        // Non-blocking publish to admin /transactions (iBankroll) for deposit PROCESSED
        try {
          const adminBackendUrl = (await import('../../configs/app.config')).default.get('admin_backend_app_url')
          const configModule = (await import('../../configs/app.config')).default
          const basicAuthUsername = configModule.get('basic_auth.username')
          const basicAuthPassword = configModule.get('basic_auth.password')
          const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
          const url = `${adminBackendUrl}/api/v1/ibankroll/transactions`
          const { v4: uuidv4 } = await import('uuid')

          const payload = {
            transaction_id: transaction.transactionId,
            message_id: uuidv4(),
            user_id: String(userId),
            type: 'deposit',
            status: 'PROCESSED',
            amount: sweepPackage.sweepCoin,
            currency: 'SC',
            processed_amount: Number(sweepPackage.amountInUsd),
            processed_currency: 'SC',
            payment_method: 'breezecash',
            payment_provider: 'breezepay',
            transaction_unix_timestamp: Math.floor(Date.now() / 1000),
            metadata: {
              page_id: transaction.paymentGatewayTxnId,
              package_id: packageDetails.packageId,
              total_sweep_coin: totalSweepCoin,
              gold_coin: goldCoin
            },
            chargedAmount: Number(sweepPackage.amountInUsd),
            chargeCurrency: 'USD'
          }

          const axiosMod = await import('axios')
          await axiosMod.default.post(url, payload, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${basicAuthToken}`
            },
            timeout: 5000
          })
        } catch (e) {
          console.error('Non-blocking iBankroll publish (deposit PROCESSED) failed:', e.message)
        }

        // Create separate transaction for GC
        // await PaymentTransactionModel.create({
        //   actioneeType: USER_TYPES.USER,
        //   actioneeId: userId,
        //   amount: goldCoin,
        //   status: TRANSACTION_STATUS.PAID,
        //   transactionType: TRANSACTION_TYPES.DEPOSIT,
        //   targetWalletId: gcWallet.walletId,
        //   currencyId: gcWallet.currencyId,
        //   paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
        //   isSuccess: true,
        //   moreDetails: {
        //     packageId: packageDetails.packageId,
        //     relatedTransaction: transaction.transactionId
        //   }
        // }, {
        //   transaction: sequelizeTransaction
        // })

        // Sync wallet.scCoin fields with wallet_sources
        await syncWalletSourceToScCoin({
          wallet: scWallet,
          WalletSourceModel,
          transaction: sequelizeTransaction
        })

        // Call referral commission service
        console.log('====referralArgs====', referralArgs, 'baseSweepCoin:', baseSweepCoin)
        await CreateReferralCommissionService.execute(referralArgs, this.context)

        // Emit wallet updates (includes updated scCoin fields)
        WalletEmitter.emitUserWalletBalance(scWallet?.toJSON(), userId)
        WalletEmitter.emitUserWalletBalance(gcWallet?.toJSON(), userId)

        if (+amount) {
          await sendSlackNotification(
            `User: ${user?.userName} with UserId: ${userId} have successfully made purchase of the amount $${+amount / 100} at ${env}. You have received ${totalSweepCoin} LiveCash and ${goldCoin} BlueChips in your wallet.`,
            'purchase'
          )
        }

        return {
          status: 200,
          message: 'Purchase processed successfully',
          sweepCoin: {
            base: baseSweepCoin,
            bonus: bonusSweepCoin,
            total: totalSweepCoin
          },
          goldCoin,
          walletSourceId: walletSource.id,
          scCoin: scWallet.scCoin // Return updated scCoin breakdown
        }
      } else if (status === 'EXPIRED' || status === 'CANCELLED') {
        transaction.status = TRANSACTION_STATUS[status]
        await transaction.save({ transaction: sequelizeTransaction })
        // Non-blocking publish for expired/cancelled
        try {
          const configModule = (await import('../../configs/app.config')).default
          const adminBackendUrl = configModule.get('admin_backend_app_url')
          const basicAuthUsername = configModule.get('basic_auth.username')
          const basicAuthPassword = configModule.get('basic_auth.password')
          const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
          const { v4: uuidv4 } = await import('uuid')
          const axiosMod = await import('axios')
          await axiosMod.default.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
            transaction_id: transaction.transactionId,
            message_id: uuidv4(),
            user_id: String(transaction.actioneeId),
            type: 'deposit',
            status: status,
            amount: Number(transaction.amount),
            currency: 'USD',
            transaction_unix_timestamp: Math.floor(Date.now() / 1000),
            metadata: { page_id: transaction.paymentGatewayTxnId }
          }, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${basicAuthToken}`
            },
            timeout: 5000
          })
        } catch (e) {
          console.error(`Non-blocking iBankroll publish (deposit ${status}) failed:`, e.message)
        }
        return { status: 200, message: `Transaction ${status.toLowerCase()}` }
      } else if (status === 'PENDING') {
        transaction.status = TRANSACTION_STATUS.PENDING
        await transaction.save({ transaction: sequelizeTransaction })
        // Non-blocking publish for pending
        try {
          const configModule = (await import('../../configs/app.config')).default
          const adminBackendUrl = configModule.get('admin_backend_app_url')
          const basicAuthUsername = configModule.get('basic_auth.username')
          const basicAuthPassword = configModule.get('basic_auth.password')
          const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
          const { v4: uuidv4 } = await import('uuid')
          const axiosMod = await import('axios')
          await axiosMod.default.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
            transaction_id: transaction.transactionId,
            message_id: uuidv4(),
            user_id: String(transaction.actioneeId),
            type: 'deposit',
            status: 'PENDING',
            amount: Number(transaction.amount),
            currency: 'USD',
            transaction_unix_timestamp: Math.floor(Date.now() / 1000),
            metadata: { page_id: transaction.paymentGatewayTxnId }
          }, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${basicAuthToken}`
            },
            timeout: 5000
          })
        } catch (e) {
          console.error('Non-blocking iBankroll publish (deposit PENDING) failed:', e.message)
        }
        return { status: 200, message: 'Transaction pending' }
      }

      return { status: 202, message: 'Unknown status' }
    } catch (error) {
      console.error('HandleSweepPackagePurchaseCallbackService Error:', error)
      return this.addError('CallbackProcessingErrorType', error.message || 'Error processing callback')
    }
  }
}
