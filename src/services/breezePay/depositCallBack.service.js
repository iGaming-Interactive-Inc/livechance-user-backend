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
// import { createSignature } from '../../helpers/cryptoPaySignature.helper'
// import DistributeDepositBonusService from '../bonus/distributeDepositBonus.service'
import sendSlackNotification from '../../services/betterStack/slackNotifier.service'

const schema = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    signature: { type: 'string' },
    data: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
        status: { type: 'string' },
        clientReferenceId: { type: 'string' },
        currency: { type: 'string' },
        amount: { type: 'number' },
        source: { type: 'string' },
        customer: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            referenceId: { type: 'string' },
            email: { type: 'string' }
          },
          required: ['id', 'referenceId', 'email']
        },
        payinDetails: {
          type: 'object',
          properties: {
            amount: { type: 'number' },
            currency: { type: 'string' },
            type: { type: 'string' },
            scheme: { type: 'string' },
            last4: { type: 'string' },
            cardType: { type: 'string' },
            bin: { type: 'string' },
            issuer: { type: 'string' }
          }
        }
      },
      required: ['pageId', 'status', 'clientReferenceId', 'currency', 'amount', 'customer']
    }
  },
  required: ['type', 'data', 'signature']
}

const constraints = ajv.compile(schema)

export default class DepositCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    try {
      const {
        pageId,
        // address,
        // pageId,
        status,
        amount
      } = this.args.data
      console.log(this.args, 'Arguments for DepositCallbackService///////////')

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

      const wallet = await WalletModel.findOne({
        where: { ownerType: USER_TYPES.USER },
        // where: { walletAddress: address, ownerType: USER_TYPES.USER },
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
      console.log(primaryCurrencyWallet, '-----------------------------primaryCurrencyWallet------------')

      const existingTransaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: pageId },
        transaction: sequelizeTransaction
      })
      console.log(existingTransaction, '-----------------------------existingtransaction------------')

      if (existingTransaction) {
        if (existingTransaction.paymentGatewayTxnId === this.args.data.pageId) {
          // If the transaction is already completed, return early
          if (existingTransaction.status === TRANSACTION_STATUS.PAID) {
            return { status: 200, message: 'Transaction already completed.' }
          }
          switch (status) {
            case 'pending': {
              existingTransaction.status = TRANSACTION_STATUS.PENDING
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'PAID': {
            // if (existingTransaction.status === TRANSACTION_STATUS.COMPLETED && existingTransaction.paymentGatewayTxnId === this.args.data.txid) {
            //   return { status: 200, message: 'Transaction already completed..' }
            // }
              existingTransaction.isSuccess = true
              existingTransaction.status = TRANSACTION_STATUS.PAID
              existingTransaction.amount = amount
              // eslint-disable-next-line no-case-declarations
              const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +amount)
              await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
              await existingTransaction.save({ transaction: sequelizeTransaction })
              WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
              break
            }

            case 'EXPIRED': {
              existingTransaction.status = TRANSACTION_STATUS.EXPIRED
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'UNPAID': {
              existingTransaction.status = TRANSACTION_STATUS.UNPAID
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            case 'refunded': {
              existingTransaction.status = TRANSACTION_STATUS.REFUNDED
              await existingTransaction.save({ transaction: sequelizeTransaction })
              break
            }

            // default: {
            //   responseObject.status = '400'
            //   responseObject.transactionStatus = 'cancelled'
            //   responseObject.error = 'Bad Request'
            //   responseObject.message = 'Unknown transaction status'
            //   return responseObject
            // }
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
          paymentMethod: PAYMENT_METHODS.BREEZE_CASH,
          paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
          transactionType: TRANSACTION_TYPES.DEPOSIT,
          transactionDateTime: moment().format('yyyy-MM-DD:HH:mm:ss'),
          currencyId,
          isSuccess: false,
          paymentGatewayTxnId: pageId,
          moreDetails: this.args.data,
          primaryWalletId: primaryCurrencyWallet.id,
          chargeCurrency: this.args.data.paid_currency,
          receivedCurrency: this.args.data.received_currency,
          receivedAmount: this.args.data.amount,
          network: this.args.data.network
        }
        console.log(transactionObj, '-----------------------------transactionObj------------')

        const user = await UserModel.findOne({
          where: { id: userId }
        })
        console.log(user, '-----------------------------user------------')
        if (status === 'completed') {
          await primaryCurrencyWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
          const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +amount)
          await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })
          WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
          await sendSlackNotification(`${user.userName} had made a Deposit of $${amount} having Transaction ID ${pageId}`)
        }
        await PaymentTransactionModel.create(transactionObj, { transaction: sequelizeTransaction })
      }
      // await DistributeDepositBonusService.execute({ callbackAmount: callbackAmount, wallet: primaryCurrencyWallet }, this.context)
      responseObject.status = status
      return responseObject
    } catch (error) {
      console.log(error, 'Error in DepositCallback===================')
      throw error
    }
  }
}

// {
//   actioneeType: 'USER',
//   actioneeId: '1',
//   amount: NaN,
//   targetWalletId: '3',
//   status: 'PAID',
//   paymentMethod: 'cryptoPay',
//   paymentGateway: 'cryptoPay',
//   transactionType: 'deposit',
//   transactionDateTime: '2025-10-10:08:40:27',
//   currencyId: '3',
//   isSuccess: false,
//   paymentGatewayTxnId: 'pay_abc123xyz',
//   moreDetails: {
//     pageId: 'pay_abc123xyz',
//     status: 'PAID',
//     clientReferenceId: 'cus_dce2a68c22e4663f',
//     customer: {
//       id: 'cus_abc123xyz',
//       referenceId: '11',
//       email: 'customer@example.com'
//     },
//     currency: 'USD',
//     amount: 100,
//     payinDetails: {
//       amount: 100,
//       currency: 'USD',
//       type: 'CARD',
//       scheme: 'AMEX',
//       last4: '0602',
//       cardType: 'CREDIT',
//       bin: '377910',
//       issuer: 'DBS BANK LTD'
//     },
//     source: 'direct'
//   },
//   primaryWalletId: '1',
//   chargeCurrency: undefined,
//   receivedCurrency: undefined,
//   receivedAmount: 100,
//   network: undefined
// } -----------------------------transactionObj------------

// dataValues: {
//     id: '1',
//     firstName: null,
//     lastName: null,
//     email: 'rverma@grepruby.io',
//     emailVerified: true,
//     encryptedPassword: '$2b$15$l7L1V2eYBi7JrZUuwwb63Oh3fuI7qhC73IWtmrstbVJXqOsN.vaqO',
//     phone: null,
//     phoneCode: null,
//     phoneVerified: false,
//     dateOfBirth: null,
//     gender: null,
//     profileImageUrl: null,
//     locale: null,
//     signInCount: 9,
//     signInIp: '::ffff:172.21.0.1',
//     parentType: null,
//     parentId: null,
//     userName: 'rverma7',
//     countryCode: null,
//     active: true,
//     selfExclusion: null,
//     deletedAt: null,
//     vipLevel: 0,
//     nickName: null,
//     disabledAt: null,
//     disabledByType: null,
//     disabledById: null,
//     nonce: null,
//     ethereumAddress: null,
//     twoFactorSecretKey: null,
//     twoFactorEnabled: false,
//     referralCode: null,
//     referrerCode: null,
//     affiliatedBy: null,
//     lastLogin: 2025-10-10T06:17:28.691Z,
//     userType: 'USER',
//     country: null,
//     userUniqueId: 'fa6f87ed-e5f1-4c97-b5b8-ac2f56594bfd',
//     sumsubKycStatus: null,
//     applicantId: null,
//     isWithdrawEnabled: true,
//     betCount: 0,
//     isLiveStreamingActive: false,
//     customerId: 'cus_2a7ad03ed4063187',
//     createdAt: 2025-09-09T12:45:44.044Z,
//     updatedAt: 2025-10-10T06:17:28.691Z
//   },
