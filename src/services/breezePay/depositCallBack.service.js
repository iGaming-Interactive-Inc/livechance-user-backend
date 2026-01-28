import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import config from '../../configs/app.config'
import { v4 as uuidv4 } from 'uuid'
import { plus } from 'number-precision'
import { PAYMENT_GATEWAY, PAYMENT_METHODS, TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
// import { createSignature } from '../../helpers/cryptoPaySignature.helper'
// import DistributeDepositBonusService from '../bonus/distributeDepositBonus.service'
import HandleSweepPackagePurchaseCallbackService from '../sweepPackage/handlePurchaseCallback.service'

const schema = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    status: { type: 'string' },
    pageId: { type: 'string' },
    amount: { type: 'number' }
    // data: {
    //   type: 'object',
    //   properties: {
    //     pageId: { type: 'string' },
    //     status: { type: 'string' },
    //     clientReferenceId: { type: 'string' },
    //     currency: { type: 'string' },
    //     amount: { type: 'number' },
    //     source: { type: 'string' },
    //     customer: {
    //       type: 'object',
    //       properties: {
    //         id: { type: 'string' },
    //         referenceId: { type: 'string' },
    //         email: { type: 'string' }
    //       },
    //       required: ['id', 'referenceId', 'email']
    //     },
    //     payinDetails: {
    //       type: 'object',
    //       properties: {
    //         amount: { type: 'number' },
    //         currency: { type: 'string' },
    //         type: { type: 'string' },
    //         scheme: { type: 'string' },
    //         last4: { type: 'string' },
    //         cardType: { type: 'string' },
    //         bin: { type: 'string' },
    //         issuer: { type: 'string' }
    //       }
    //     }
    //   },
    //   required: ['pageId', 'status', 'clientReferenceId', 'currency', 'amount', 'customer']
    // }

  },
  // required: ['type', 'data', ]
  required: ['status', 'pageId', 'amount']
}

const constraints = ajv.compile(schema)

export default class DepositCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        pageId,
        status,
        amount
      } = this.args

      const {
        dbModels: {
          Wallet: WalletModel,
          User: UserModel,
          PaymentTransaction: PaymentTransactionModel
        },
        sequelizeTransaction
      } = this.context

      const callbackAmount = parseFloat(amount)

      // First check if this is a sweep package purchase
      const existingTransaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })

      if (existingTransaction && existingTransaction.moreDetails?.isPurchase) {
        // This is a sweep package purchase, delegate to purchase callback service
        const { result, successful, errors } = await HandleSweepPackagePurchaseCallbackService.execute(
          this.args,
          this.context
        )

        if (!successful) {
          return this.addError('PurchaseCallbackErrorType', errors?.join(', ') || 'Purchase callback failed')
        }

        return result
      }

      if (!existingTransaction) {
        return this.addError('TransactionNotFoundError', 'Transaction not found for provided pageId')
      }

      const userId = existingTransaction.actioneeId

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      switch (status) {
        case 'PENDING': {
          existingTransaction.status = TRANSACTION_STATUS.PENDING
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'PENDING',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit PENDING) failed:', e.message) }
          return { status: 200, message: 'Transaction status updated to PENDING.' }
        }
        case 'PAID': {
          if (existingTransaction.status === TRANSACTION_STATUS.PAID) {
            return { status: 200, message: 'Transaction already completed.' }
          }
          existingTransaction.isSuccess = true
          existingTransaction.status = TRANSACTION_STATUS.PAID
          existingTransaction.amount = callbackAmount
          if (primaryCurrencyWallet) {
            const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +callbackAmount)
            await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
            WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
          }
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'PROCESSED',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit PROCESSED) failed:', e.message) }
          return { status: 200, message: 'Deposit completed.' }
        }
        case 'EXPIRED': {
          existingTransaction.status = TRANSACTION_STATUS.EXPIRED
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'EXPIRED',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit EXPIRED) failed:', e.message) }
          return { status: 200, message: 'Deposit expired.' }
        }
        case 'UNPAID': {
          existingTransaction.status = TRANSACTION_STATUS.UNPAID
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'UNPAID',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit UNPAID) failed:', e.message) }
          return { status: 200, message: 'Deposit unpaid.' }
        }
        case 'REFUNDED': {
          existingTransaction.status = TRANSACTION_STATUS.REFUNDED
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'REFUNDED',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit REFUNDED) failed:', e.message) }
          return { status: 200, message: 'Deposit refunded.' }
        }
        case 'CANCELLED': {
          existingTransaction.status = TRANSACTION_STATUS.CANCELLED
          await existingTransaction.save({ transaction: sequelizeTransaction })
          try {
            const adminBackendUrl = config.get('admin_backend_app_url')
            const basicAuthUsername = config.get('basic_auth.username')
            const basicAuthPassword = config.get('basic_auth.password')
            const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
            await axios.post(`${adminBackendUrl}/api/v1/ibankroll/transactions`, {
              transaction_id: existingTransaction.transactionId,
              message_id: uuidv4(),
              user_id: String(userId),
              type: 'deposit',
              status: 'CANCELLED',
              amount: callbackAmount,
              currency: 'USD',
              transaction_unix_timestamp: Math.floor(Date.now() / 1000),
              metadata: { page_id: pageId }
            }, {
              headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuthToken}` },
              timeout: 5000
            })
          } catch (e) { console.error('iBankroll publish (deposit CANCELLED) failed:', e.message) }
          return { status: 200, message: 'Deposit cancelled.' }
        }
        default:
          return { status: 202, message: `Unknown transaction status: ${status}` }
      }
    } catch (error) {
      console.log(error, 'Error in DepositCallback===================')
      throw error
    }
  }
}
