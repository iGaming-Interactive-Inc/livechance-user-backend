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
    paymentGatewayTxnId: { type: 'string' },
    reason: { type: 'string' }
  },
  required: ['paymentGatewayTxnId']
}

const constraints = ajv.compile(schema)

export default class DeclinePayoutService extends ServiceBase {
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
        sequelizeTransaction
      } = this.context

      const { paymentGatewayTxnId, reason } = this.args

      // ---- 1. Find transaction ----
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return this.addError('RecordNotFoundErrorType', 'Transaction not found')
      }

      // ---- 2. Verify it's in PENDING status ----
      if (transaction.status !== TRANSACTION_STATUS.PENDING) {
        return this.addError('InvalidActionErrorType',
          `Cannot decline a transaction in ${transaction.status} status. Only PENDING transactions can be declined.`)
      }

      const pageId = paymentGatewayTxnId
      const userId = transaction.actioneeId

      // ---- 3. Lock wallet and restore balance if it was deducted ----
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

      // ---- 4. Cancel on Breeze ----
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
        console.error(`Failed to cancel Breeze payout ${pageId}: ${cancelErr.response?.data || cancelErr.message}`)
      }

      // ---- 5. Update transaction ----
      transaction.status = TRANSACTION_STATUS.CANCELLED
      transaction.comments = reason
        ? `Declined by admin: ${reason}. ${wasDeducted ? 'Balance restored.' : ''}`
        : `Declined by admin. ${wasDeducted ? 'Balance restored.' : ''}`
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
        metadata: {
          declined_by_admin: true,
          reason: reason || 'No reason provided',
          balance_restored: wasDeducted
        }
      })

      return {
        successful: true,
        message: wasDeducted
          ? 'Payout declined. Balance restored to user.'
          : 'Payout declined.',
        newBalance: walletInfo.amount
      }
    } catch (error) {
      console.error('Decline payout error:', error.message)
      return this.addError('SomethingWentWrongErrorType',
        `Failed to decline payout: ${error.message}`)
    }
  }
}
