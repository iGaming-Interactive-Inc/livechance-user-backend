
import { plus } from 'number-precision'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import {
  PAYMENT_GATEWAY,
  PAYMENT_METHODS,
  TRANSACTION_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES
} from '../../libs/constants'
import moment from 'moment'

const schema = {
  type: 'object',
  properties: {
    type: { type: 'string' }, // e.g. PAYMENT_SUCCEEDED
    data: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
        status: { type: 'string' }, // e.g. PAID, EXPIRED
        clientReferenceId: { type: 'string' }, // your unique order id
        amount: { type: 'string' },
        currency: { type: 'string' }
      },
      required: ['pageId', 'status', 'clientReferenceId']
    },
    signature: { type: 'string' }
  },
  required: ['type', 'data', 'signature']
}

const constraints = ajv.compile(schema)

export default class DepositCallback extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    const {
      type,
      data: {
        pageId,
        status,
        clientReferenceId,
        amount,
        currency
      }
    } = this.args

    const {
      dbModels: {
        Wallet: WalletModel,
        PaymentTransaction: PaymentTransactionModel
      },
      sequelizeTransaction
    } = this.context

    try {
      // Step 1: Verify webhook type
      if (type !== 'PAYMENT_SUCCEEDED' && type !== 'PAYMENT_FAILED') {
        return { status: 400, message: 'Unsupported webhook type' }
      }

      // Step 2: Find user wallet (using your mapping of clientReferenceId → user/wallet)
      const wallet = await WalletModel.findOne({
        where: { ownerId: clientReferenceId, ownerType: USER_TYPES.USER },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      if (!wallet) {
        return { status: 400, message: 'Wallet not found for clientReferenceId' }
      }

      const { id: walletId, ownerId: userId, currencyId } = wallet

      // Step 3: Handle transaction status
      let txnStatus = TRANSACTION_STATUS.PENDING
      let isSuccess = false

      if (status === 'PAID') {
        txnStatus = TRANSACTION_STATUS.COMPLETED
        isSuccess = true

        // Update wallet balance
        const newBalance = plus(+wallet.amount, +amount)
        await wallet.set({ amount: newBalance }).save({ transaction: sequelizeTransaction })
        WalletEmitter.emitUserWalletBalance(wallet?.toJSON(), userId)
      } else if (status === 'EXPIRED' || status === 'CANCELLED') {
        txnStatus = TRANSACTION_STATUS.CANCELED
      }

      // Step 4: Save payment transaction
      await PaymentTransactionModel.create({
        actioneeType: USER_TYPES.USER,
        actioneeId: userId,
        amount: amount,
        targetWalletId: walletId,
        status: txnStatus,
        paymentMethod: PAYMENT_METHODS.BREEZE_PAY,
        paymentGateway: PAYMENT_GATEWAY.BREEZE_PAY,
        transactionType: TRANSACTION_TYPES.DEPOSIT,
        transactionDateTime: moment().format('YYYY-MM-DD HH:mm:ss'),
        currencyId,
        isSuccess,
        paymentGatewayTxnId: pageId,
        moreDetails: this.args
      }, { transaction: sequelizeTransaction })

      responseObject.status = txnStatus
      responseObject.message = `Deposit ${status}`
      return responseObject
    } catch (err) {
      console.error('DepositCallback Error:', err)
      throw err
    }
  }
}
