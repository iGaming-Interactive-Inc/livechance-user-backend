import axios from 'axios'
import ServiceBase from '../../libs/serviceBase'
import config from '../../configs/app.config'
import { TRANSACTION_STATUS } from '../../libs/constants'

export default class GetPayoutPageService extends ServiceBase {
  async run () {
    try {
      const {
        dbModels: { PaymentTransaction: PaymentTransactionModel },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      const { transactionId } = this.args

      // Find the transaction and verify it belongs to this user
      const transaction = await PaymentTransactionModel.findOne({
        where: {
          transactionId,
          actioneeId: userId
        },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return this.addError('TransactionNotFoundError', 'Transaction not found')
      }

      // Only allow reopening CREATED or PENDING transactions
      if (![TRANSACTION_STATUS.CREATED, TRANSACTION_STATUS.PENDING].includes(transaction.status)) {
        return this.addError('CannotReopenError',
          `Cannot reopen a transaction in ${transaction.status} status.`)
      }

      const pageId = transaction.paymentGatewayTxnId

      // Fetch payout page from Breeze
      const apiKey = config.get('breezecash.breezecash_api_key')
      const apiUrl = `${config.get('breezecash.breezecash_api_url')}/payout_pages/${pageId}?livemode=${config.get('breezecash.breezecash_live_mode')}`

      const response = await axios.get(apiUrl, {
        headers: { Accept: 'application/json' },
        auth: { username: apiKey, password: '' }
      })

      return {
        success: true,
        message: 'Payout page fetched successfully',
        data: response.data
      }
    } catch (error) {
      console.error('Error fetching payout page:', error?.response?.data || error.message)
      return this.addError('GetPayoutPageError', 'Failed to fetch payout page details')
    }
  }
}
