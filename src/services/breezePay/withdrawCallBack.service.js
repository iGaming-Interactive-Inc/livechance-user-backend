import { plus } from 'number-precision'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import {
  PAYMENT_GATEWAY,
  PAYMENT_METHODS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  EMAIL_TEMPLATE_CATEGORY // if needed for future email integration
} from '../../libs/constants'
import moment from 'moment'

const schema = {
  type: 'object',
  properties: {
    type: { type: 'string' }, // e.g., OFFRAMP_STATUS_UPDATE, PAYMENT_SUCCEEDED
    data: {
      type: 'object',
      properties: {
        payoutId: { type: 'string' }, // Breeze payout identifier
        status: { type: 'string' }, // e.g., COMPLETED, FAILED
        clientReferenceId: { type: 'string' }, // Your internal user/order identifier
        amount: { type: 'number' },
        currency: { type: 'string' }
      },
      required: ['payoutId', 'status']
    },
    signature: { type: 'string' }
  },
  required: ['type', 'data', 'signature']
}

const constraints = ajv.compile(schema)

export default class WithdrawalCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    const {
      type,
      data: { payoutId, status, clientReferenceId, amount }
    } = this.args
    console.log(this.args, '-----------------11111-----------')

    const {
      dbModels: {
        Wallet: WalletModel,
        PaymentTransaction: PaymentTransactionModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    try {
      if (type !== 'OFFRAMP_STATUS_UPDATE') {
        return { status: 400, message: `Unsupported webhook type: ${type}` }
      }

      // Step 1: Locate the withdrawal transaction
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: payoutId },
        transaction: sequelizeTransaction
      })
      console.log(transaction, '-----------------transaction-----------')

      if (!transaction) {
        return { status: 404, message: 'Transaction not found.' }
      }

      // Step 2: Retrieve associated wallet and user
      const wallet = await WalletModel.findOne({
        where: { id: transaction.sourceWalletId },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })
      console.log(wallet, '-----------------wallet-----------')

      if (!wallet) {
        return { status: 404, message: 'Wallet not found.' }
      }

      const user = await UserModel.findOne({
        where: { id: wallet.ownerId },
        attributes: ['id', 'userName', 'email'],
        transaction: sequelizeTransaction
      })
      console.log(user, '-----------------user-----------')

      // Step 3: Update transaction and wallet balance based on status
      if (status === 'COMPLETED') {
        transaction.status = TRANSACTION_STATUS.COMPLETED
        transaction.transactionDateTime = moment().format('YYYY-MM-DD HH:mm:ss')
      } else {
        // Refund: return amount to the wallet
        transaction.status = TRANSACTION_STATUS.FAILED
        const newBalance = plus(+wallet.amount, +amount)
        await wallet.set({ amount: newBalance }).save({ transaction: sequelizeTransaction })
        WalletEmitter.emitUserWalletBalance(wallet.toJSON(), wallet.ownerId)
      }
      await transaction.save({ transaction: sequelizeTransaction })

      responseObject.status = transaction.status
      responseObject.message = `Withdrawal ${status}`

      return responseObject
    } catch (err) {
      console.error('WithdrawalCallbackService Error:', err)
      throw err
    }
  }
}
