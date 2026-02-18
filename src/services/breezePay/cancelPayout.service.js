import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { TRANSACTION_STATUS, WALLET_SOURCE_STATUS } from '../../libs/constants'
import { Op } from 'sequelize'
import { restoreToWalletSources } from '../../helpers/walletSync.helper'
import { safeAdd } from './helpers/balanceManager'
import { publishWithdrawalEvent } from './helpers/iBankrollPublisher'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

const schema = {
  type: 'object',
  properties: {
    transactionId: { type: 'string' }
  },
  required: ['transactionId']
}

const constraints = ajv.compile(schema)

export default class CancelPayoutService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          PaymentTransaction: PaymentTransactionModel,
          Wallet: WalletModel,
          Currency: CurrencyModel,
          WalletSource: WalletSourceModel
        },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      // ---- 1. Find the transaction ----
      const transaction = await PaymentTransactionModel.findOne({
        where: {
          transactionId: this.args.transactionId,
          actioneeId: userId
        },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return this.addError('RecordNotFoundErrorType', 'Transaction not found')
      }

      // ---- 2. Verify it can be cancelled (CREATED or PENDING only) ----
      if (![TRANSACTION_STATUS.CREATED, TRANSACTION_STATUS.PENDING].includes(transaction.status)) {
        return this.addError('InvalidActionErrorType',
          `Cannot cancel a transaction in ${transaction.status} status. Only CREATED or PENDING transactions can be cancelled.`)
      }

      const pageId = transaction.paymentGatewayTxnId

      // ---- 3. Cancel on Breeze ----
      try {
        const apiKey = config.get('breezecash.breezecash_api_key')
        const liveMode = config.get('breezecash.breezecash_live_mode')
        await axios.post(
          `${config.get('breezecash.breezecash_api_url')}/payout_pages/${pageId}/cancel?livemode=${liveMode}`,
          {},
          {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
            },
            timeout: 10000
          }
        )
      } catch (cancelErr) {
        console.error(`Failed to cancel Breeze payout page ${pageId}: ${cancelErr.response?.data || cancelErr.message}`)
        // Continue anyway — we still restore balance on our side
      }

      // ---- 4. Lock wallet and restore balance ----
      const walletInfo = await WalletModel.findOne({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { id: transaction.sourceWalletId },
        include: [{ attributes: ['code'], model: CurrencyModel, as: 'currency' }],
        transaction: sequelizeTransaction
      })

      if (!walletInfo) {
        return this.addError('NoWalletFoundErrorType', 'Wallet not found')
      }

      const wasDeducted = transaction.moreDetails?.balanceDeducted === true ||
        transaction.moreDetails?.balanceDeductedAtProcessing === true

      if (wasDeducted) {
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
            amount: transaction.amount,
            walletSources,
            wallet: walletInfo,
            WalletSourceModel,
            transaction: sequelizeTransaction,
            deductionBreakdown
          })
          await walletInfo.reload({ transaction: sequelizeTransaction })
        } catch (err) {
          console.error(`Restoration failed: ${err.message} — falling back to simple addition`)
          walletInfo.amount = safeAdd(walletInfo.amount, transaction.amount)
          await walletInfo.save({ transaction: sequelizeTransaction })
        }
      }

      // ---- 5. Update transaction ----
      transaction.status = TRANSACTION_STATUS.CANCELLED
      transaction.comments = wasDeducted
        ? 'Cancelled by user. Balance restored.'
        : 'Cancelled by user.'
      await transaction.save({ transaction: sequelizeTransaction })

      // ---- 6. Emit wallet update ----
      WalletEmitter.emitUserWalletBalance({
        ...walletInfo.toJSON()
      }, userId)

      // ---- 7. Publish event ----
      await publishWithdrawalEvent({
        transaction,
        userId,
        status: 'CANCELLED',
        amount: transaction.amount,
        currency: 'SC',
        pageId,
        metadata: { cancelled_by_user: true, balance_restored: wasDeducted }
      })

      return {
        successful: true,
        message: 'Withdrawal cancelled successfully. Balance has been restored.',
        newBalance: walletInfo.amount
      }
    } catch (error) {
      console.error('Cancel payout error:', error.message)
      return this.addError('SomethingWentWrongErrorType', `Failed to cancel withdrawal: ${error.message}`)
    }
  }
}
