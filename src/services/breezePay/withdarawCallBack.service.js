import { plus } from 'number-precision'
import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { deductFromWalletSources } from '../../helpers/walletSync.helper'
import CalculateRedeemableBalanceService from '../redemption/calculateRedeemableBalance.service'

const schema = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    status: { type: 'string' },
    pageId: { type: 'string' },
    amount: { type: 'number' }
  },
  required: ['status', 'pageId', 'amount']
}

const constraints = ajv.compile(schema)

export default class WithdrawalCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    // const responseObject = {}
    try {
      const {
        dbModels: {
          Wallet: WalletModel,
          PaymentTransaction: PaymentTransactionModel,
          Currency: CurrencyModel,
          WalletSource: WalletSourceModel
        },
        auth: {
          id: userId
        },
        sequelizeTransaction
      } = this.context

      const {
        pageId,
        amount: withdrawAmount
      } = this.args

      // const userId = this.args.data.customer_id
      // const customId = this.args.data.custom_id
      const paymentStatus = this.args.status

      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })

      if (!transaction) return { status: 404, message: 'Transaction not found.' }

      const walletInfo = await WalletModel.findOne({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { id: transaction.sourceWalletId },
        include: [
          {
            attributes: ['code'],
            model: CurrencyModel,
            as: 'currency'
          }
        ],
        transaction: sequelizeTransaction
      })

      if (!walletInfo) return { status: 404, message: 'Wallet not found.' }

      const { result, successful, errors } = await CalculateRedeemableBalanceService.execute({ userId }, this.context)

      if (!result.isEligible || !successful) {
        return this.addError('NotEligibleForRedemption', 'Redemption eligibility criteria not met.')
      }

      console.log(`🔍 REDEMPTION DATA: Total redeemable: ${result.redeemableBalance}, WSC: ${result.scCoin.wsc}, BSC: ${result.scCoin.bsc}`)

      // Handle different payout statuses
      switch (paymentStatus) {
        case 'CREATED':
          if (transaction.status === TRANSACTION_STATUS.COMPLETED) {
            return { status: 200, message: 'Transaction already completed...' }
          }

          console.log(`🔍 WITHDRAWAL DEBUG: Processing CREATED status for pageId: ${pageId}`)
          console.log(`🔍 WITHDRAWAL DEBUG: Withdrawal amount: ${withdrawAmount} SC`)
          console.log(`🔍 WITHDRAWAL DEBUG: Wallet before - amount: ${walletInfo.amount}, scCoin:`, JSON.stringify(walletInfo.scCoin, null, 2))

          // Get wallet sources that are eligible for redemption (active or completed)
          const walletSources = await WalletSourceModel.findAll({
            where: {
              walletId: walletInfo.id,
              status: {
                [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
              }
            },
            lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletSourceModel },
            transaction: sequelizeTransaction
          })

          console.log(`🔍 WITHDRAWAL DEBUG: Found ${walletSources.length} eligible wallet sources`)

          if (walletSources.length > 0) {
            // Use redemption data from CalculateRedeemableBalanceService
            // This avoids recalculation and maintains consistency
            await deductFromWalletSources({
              amount: withdrawAmount,
              walletSources,
              wallet: walletInfo,
              WalletSourceModel,
              transaction: sequelizeTransaction,
              redemptionData: result // Pass the calculated redemption data
            })

            // Reload wallet to get updated scCoin values
            await walletInfo.reload({ transaction: sequelizeTransaction })

            console.log(`🔍 WITHDRAWAL DEBUG: Wallet after - amount: ${walletInfo.amount}, scCoin:`, JSON.stringify(walletInfo.scCoin, null, 2))
          } else {
            console.log(`⚠️ WITHDRAWAL WARNING: No eligible wallet sources found`)
            walletInfo.amount = Math.max(0, walletInfo.amount - withdrawAmount)
            await walletInfo.save({ transaction: sequelizeTransaction })
          }

          transaction.status = TRANSACTION_STATUS.COMPLETED
          transaction.comments = 'The withdrawal was successful'
          await transaction.save({ transaction: sequelizeTransaction })

          // Emit wallet update with new scCoin values
          WalletEmitter.emitUserWalletBalance(walletInfo?.toJSON(), walletInfo.ownerId)

          return { status: 200, message: 'Transaction successful.' }

        case 'EXPIRED':
          transaction.status = TRANSACTION_STATUS.EXPIRED
          transaction.comments = 'The withdrawal was expired'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          WalletEmitter.emitUserWalletBalance(walletInfo?.toJSON(), walletInfo.ownerId)
          return { status: 200, message: 'Transaction expired' }

        case 'CANCELLED':
          transaction.status = TRANSACTION_STATUS.CANCELLED
          transaction.comments = 'The withdrawal was cancelled'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          WalletEmitter.emitUserWalletBalance(walletInfo?.toJSON(), walletInfo.ownerId)
          return { status: 200, message: 'Transaction cancelled.' }

        case 'PENDING':
          transaction.status = TRANSACTION_STATUS.PENDING
          transaction.comments = 'The withdrawal is pending'
          await transaction.save({ transaction: sequelizeTransaction })
          return { status: 200, message: 'Transaction is pending.' }

        case 'sent':
          transaction.status = TRANSACTION_STATUS.SENT
          transaction.comments = 'The withdrawal is on sent'
          await transaction.save({ transaction: sequelizeTransaction })
          return { status: 200, message: 'Transaction is sent.' }

        case 'PROCESSING':
          transaction.status = TRANSACTION_STATUS.PROCESSING
          transaction.comments = 'The withdrawal is on processing'
          await transaction.save({ transaction: sequelizeTransaction })
          return { status: 200, message: 'Transaction is processing.' }

          // case 'on_hold':
          //   transaction.status = TRANSACTION_STATUS.ON_HOLD
          //   transaction.comments = 'The withdrawal is on hold'
          //   await transaction.save({ transaction: sequelizeTransaction })
          //   return { status: 200, message: 'Transaction is on hold.' }

        case 'REFUNDED':
          transaction.status = TRANSACTION_STATUS.REFUNDED
          transaction.comments = 'The withdrawal has been refunded'
          walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
          await walletInfo.save({ transaction: sequelizeTransaction })
          await transaction.save({ transaction: sequelizeTransaction })
          WalletEmitter.emitUserWalletBalance(walletInfo?.toJSON(), walletInfo.ownerId)
          return { status: 200, message: 'Transaction has been refunded.' }

        default:
          return { status: 202, message: 'Unknown transaction status.' }
      }
    } catch (error) {
      return this.addError('RedemptionCallbackError', 'Failed to do redemption' || error.message)
    }
  }
}
