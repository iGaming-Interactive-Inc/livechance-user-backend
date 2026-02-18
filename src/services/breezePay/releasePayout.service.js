import axios from 'axios'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { TRANSACTION_STATUS } from '../../libs/constants'
import { publishWithdrawalEvent } from './helpers/iBankrollPublisher'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

const schema = {
  type: 'object',
  properties: {
    paymentGatewayTxnId: { type: 'string' }
  },
  required: ['paymentGatewayTxnId']
}

const constraints = ajv.compile(schema)

export default class ReleasePayoutService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          PaymentTransaction: PaymentTransactionModel,
          Wallet: WalletModel,
          Currency: CurrencyModel
        },
        sequelizeTransaction
      } = this.context

      const { paymentGatewayTxnId } = this.args

      // ---- 1. Find transaction ----
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return this.addError('RecordNotFoundErrorType', 'Transaction not found')
      }

      // ---- 2. Verify it's in PENDING status with balance deducted ----
      if (transaction.status !== TRANSACTION_STATUS.PENDING) {
        return this.addError('InvalidActionErrorType',
          `Cannot release a transaction in ${transaction.status} status. Only PENDING transactions can be released.`)
      }

      if (!transaction.moreDetails?.balanceDeducted) {
        return this.addError('InvalidActionErrorType',
          'Cannot release: balance has not been deducted yet.')
      }

      // ---- 3. Call Breeze release API ----
      const apiKey = config.get('breezecash.breezecash_api_key')
      const liveMode = config.get('breezecash.breezecash_live_mode')
      const apiUrl = config.get('breezecash.breezecash_api_url')

      await axios.post(
        `${apiUrl}/payout_pages/${paymentGatewayTxnId}/release?livemode=${liveMode}`,
        {},
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
          },
          timeout: 10000
        }
      )

      // ---- 4. Update transaction ----
      transaction.comments = 'Released by admin. Awaiting Breeze processing.'
      await transaction.save({ transaction: sequelizeTransaction })

      // ---- 5. Emit wallet update ----
      const walletInfo = await WalletModel.findOne({
        where: { id: transaction.sourceWalletId },
        include: [{ attributes: ['code'], model: CurrencyModel, as: 'currency' }],
        transaction: sequelizeTransaction
      })

      if (walletInfo) {
        WalletEmitter.emitUserWalletBalance({
          ...walletInfo.toJSON()
        }, transaction.actioneeId)
      }

      // ---- 6. Publish to iBankroll ----
      await publishWithdrawalEvent({
        transaction,
        userId: transaction.actioneeId,
        status: 'RELEASED',
        amount: transaction.amount,
        currency: 'SC',
        pageId: paymentGatewayTxnId,
        metadata: { released_by_admin: true }
      })

      return {
        successful: true,
        message: 'Payout released successfully.'
      }
    } catch (error) {
      console.error('Release payout error:', error.response?.data || error.message)
      return this.addError('SomethingWentWrongErrorType',
        `Failed to release payout: ${error.response?.data?.errorMessage || error.message}`)
    }
  }
}
