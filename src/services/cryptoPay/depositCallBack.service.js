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
import { createSignature } from '../../helpers/cryptoPaySignature.helper'
import DistributeDepositBonusService from '../bonus/distributeDepositBonus.service'
import sendSlackNotification from '../../services/betterStack/slackNotifier.service'

const schema = {
  type: 'object',
  properties: {
    data: {
      type: 'object'
    }
  }
}

const constraints = ajv.compile(schema)

export default class DepositCallback extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    try {
      const {
        txid: txnid,
        address,
        status,
        received_amount: receivedAmount
      } = this.args.data

      const {
        dbModels: {
          Wallet: WalletModel,
          User: UserModel,
          PaymentTransaction: PaymentTransactionModel
        },
        sequelizeTransaction
      } = this.context

      const date = new Date().toISOString()

      await createSignature(this.args, 'post', '/api/channels', date)

      const callbackAmount = parseFloat(receivedAmount)

      const wallet = await WalletModel.findOne({
        where: { walletAddress: address, ownerType: USER_TYPES.USER },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })
      if (!wallet) {
        responseObject.status = '400'
        responseObject.error = 'Bad Request'
        responseObject.message = 'The wallet address is not present in our database'
        return responseObject
      }

      const { id: walletId, ownerId: userId, currencyId } = wallet
      // const multiCurrencyAmount = await rateConversionUtils(paidCurrency, callbackAmount);

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      const existingTransaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: txnid },
        transaction: sequelizeTransaction
      })
      console.log(existingTransaction, '-----------------------------existingtransaction------------')

      if (existingTransaction) {
        if (existingTransaction.paymentGatewayTxnId === this.args.data.txid) {
          // If the transaction is already completed, return early
          if (existingTransaction.status === TRANSACTION_STATUS.COMPLETED) {
            return { status: 200, message: 'Transaction already completed.' }
          }
          switch (status) {
            case 'pending': {
              existingTransaction.status = TRANSACTION_STATUS.PENDING
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'completed': {
            // if (existingTransaction.status === TRANSACTION_STATUS.COMPLETED && existingTransaction.paymentGatewayTxnId === this.args.data.txid) {
            //   return { status: 200, message: 'Transaction already completed..' }
            // }
              existingTransaction.isSuccess = true
              existingTransaction.status = TRANSACTION_STATUS.COMPLETED
              existingTransaction.amount = receivedAmount
              // eslint-disable-next-line no-case-declarations
              const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +receivedAmount)
              await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
              await existingTransaction.save({ transaction: sequelizeTransaction })
              WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
              break
            }

            case 'canceled': {
              existingTransaction.status = TRANSACTION_STATUS.CANCELED
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'on_hold': {
              existingTransaction.status = TRANSACTION_STATUS.ON_HOLD
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'refunded': {
              existingTransaction.status = TRANSACTION_STATUS.REFUNDED
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            default: {
              responseObject.status = '400'
              responseObject.transactionStatus = 'cancelled'
              responseObject.error = 'Bad Request'
              responseObject.message = 'Unknown transaction status'
              return responseObject
            }
          }

          responseObject.status = status
          responseObject.message = 'Transaction status has been updated'
          return responseObject
        }
      } else {
        const transactionObj = {
          actioneeType: USER_TYPES.USER,
          actioneeId: userId,
          amount: callbackAmount,
          targetWalletId: walletId,
          status: status,
          paymentMethod: PAYMENT_METHODS.CRYPTO_PAY,
          paymentGateway: PAYMENT_GATEWAY.CRYPTO_PAY,
          transactionType: TRANSACTION_TYPES.DEPOSIT,
          transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
          currencyId,
          isSuccess: false,
          paymentGatewayTxnId: txnid,
          moreDetails: this.args.data,
          primaryWalletId: primaryCurrencyWallet.id,
          chargeCurrency: this.args.data.paid_currency,
          receivedCurrency: this.args.data.received_currency,
          receivedAmount: this.args.data.received_amount,
          network: this.args.data.network
        }
        const user = await UserModel.findOne({
          where: { id: userId }
        })

        if (status === 'completed') {
          await primaryCurrencyWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
          const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +receivedAmount)
          await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
          WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
          await sendSlackNotification(`${user.userName} had made a Deposit of $${receivedAmount} having Transaction ID ${txnid}`, 'purchase')
        }
        await PaymentTransactionModel.create(transactionObj, { transaction: sequelizeTransaction })
      }
      await DistributeDepositBonusService.execute({ callbackAmount: callbackAmount, wallet: primaryCurrencyWallet }, this.context)
      responseObject.status = status
      return responseObject
    } catch (error) {
      console.log(error, 'Error in DepositCallback')
      throw error
    }
  }
}
