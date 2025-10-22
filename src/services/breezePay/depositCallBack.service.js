import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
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
    // const responseObject = {}

    try {
      // const {
      //   pageId,
      //   // address,
      //   // pageId,
      //   status,
      //   amount
      // } = this.args.data
      // console.log(this.args, 'Arguments for DepositCallbackService///////////')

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

      // const date = new Date().toISOString()

      // await createSignature(this.args, 'post', '/api/channels', date)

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

      // Original deposit callback logic for non-purchase deposits
      // const wallet = await WalletModel.findOne({
      //   where: { ownerType: USER_TYPES.USER },
      //   // where: { walletAddress: address, ownerType: USER_TYPES.USER },
      //   lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      //   transaction: sequelizeTransaction
      // })
      // if (!wallet) {
      //   responseObject.status = '400'
      //   responseObject.error = 'Bad Request'
      //   responseObject.message = 'The wallet address is not present in our database'
      //   return responseObject
      // }

      // const { id: walletId, ownerId: userId, currencyId } = wallet
      // // const multiCurrencyAmount = await rateConversionUtils(paidCurrency, callbackAmount);

      // const primaryCurrencyWallet = await WalletModel.findOne({
      //   where: { ownerId: userId, primary: true },
      //   lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      //   transaction: sequelizeTransaction
      // })

      // if (existingTransaction) {
      //   if (existingTransaction.paymentGatewayTxnId === this.args.data.pageId) {
      //     // If the transaction is already completed, return early
      //     if (existingTransaction.status === TRANSACTION_STATUS.PAID) {
      //       return { status: 200, message: 'Transaction already completed.' }
      //     }
      //     switch (status) {
      //       case 'PENDING': {
      //         existingTransaction.status = TRANSACTION_STATUS.PENDING
      //         await existingTransaction.save({ transaction: sequelizeTransaction })
      //         break
      //       }

      //       case 'PAID': {
      //       // if (existingTransaction.status === TRANSACTION_STATUS.COMPLETED && existingTransaction.paymentGatewayTxnId === this.args.data.txid) {
      //       //   return { status: 200, message: 'Transaction already completed..' }
      //       // }
      //         existingTransaction.isSuccess = true
      //         existingTransaction.status = TRANSACTION_STATUS.PAID
      //         existingTransaction.amount = amount
      //         // eslint-disable-next-line no-case-declarations
      //         const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +amount)
      //         await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
      //         await existingTransaction.save({ transaction: sequelizeTransaction })
      //         WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
      //         break
      //       }

      //       case 'EXPIRED': {
      //         existingTransaction.status = TRANSACTION_STATUS.EXPIRED
      //         await existingTransaction.save({ transaction: sequelizeTransaction })
      //         break
      //       }

      //       case 'UNPAID': {
      //         existingTransaction.status = TRANSACTION_STATUS.UNPAID
      //         await existingTransaction.save({ transaction: sequelizeTransaction })
      //         break
      //       }

      //       case 'refunded': {
      //         existingTransaction.status = TRANSACTION_STATUS.REFUNDED
      //         await existingTransaction.save({ transaction: sequelizeTransaction })
      //         break
      //       }

      //       // default: {
      //       //   responseObject.status = '400'
      //       //   responseObject.transactionStatus = 'cancelled'
      //       //   responseObject.error = 'Bad Request'
      //       //   responseObject.message = 'Unknown transaction status'
      //       //   return responseObject
      //       // }
      //     }

      //     responseObject.status = status
      //     responseObject.message = 'Transaction status has been updated'
      //     return responseObject
      //   }
      // } else {
      //   const transactionObj = {
      //     actioneeType: USER_TYPES.USER,
      //     actioneeId: userId,
      //     amount: callbackAmount,
      //     targetWalletId: walletId,
      //     status: status,
      //     paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
      //     paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
      //     // transactionType: TRANSACTION_TYPES.DEPOSIT,
      //     transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
      //     currencyId,
      //     isSuccess: false,
      //     paymentGatewayTxnId: pageId,
      //     moreDetails: this.args.data,
      //     primaryWalletId: primaryCurrencyWallet.id,
      //     chargeCurrency: this.args.data.paid_currency,
      //     receivedCurrency: this.args.data.received_currency,
      //     receivedAmount: this.args.data.amount,
      //     network: this.args.data.network
      //   }

      //   const user = await UserModel.findOne({
      //     where: { id: userId }
      //   })

      //   if (status === 'completed') {
      //     await primaryCurrencyWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
      //     const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +amount)
      //     await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
      //     WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
      //     await sendSlackNotification(`${user.userName} had made a Deposit of $${amount} having Transaction ID ${pageId}`)
      //   }
      //   await PaymentTransactionModel.create(transactionObj, { transaction: sequelizeTransaction })
      // }
      // // await DistributeDepositBonusService.execute({ callbackAmount: callbackAmount, wallet: primaryCurrencyWallet }, this.context)
      // responseObject.status = status
      // return responseObject
    } catch (error) {
      console.log(error, 'Error in DepositCallback===================')
      throw error
    }
  }
}
