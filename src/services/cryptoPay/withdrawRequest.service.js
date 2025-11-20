import { minus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import moment from 'moment'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

import {
  WITHDRAW_REQUEST_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  PAYMENT_METHODS,
  // EMAIL_TEMPLATE_CATEGORY,
  PAYMENT_GATEWAY
} from '../../libs/constants'
import sendSlackNotification from '../betterStack/slackNotifier.service'

const schema = {
  type: 'object'
}

const constraints = ajv.compile(schema)

/**
 * Provides service to withdraw request for a user
 * @class WithdrawRequestService
 * @extends {ServiceBase}
 */
export default class WithdrawRequest extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          User: UserModel,
          WithdrawRequest: WithdrawRequestModel,
          PaymentTransaction: PaymentTransactionModel,
          Wallet: WalletModel,
          Currency: CurrencyModel
        },
        auth: { id: userId, email },
        sequelizeTransaction
      } = this.context

      const walletObj = {
        withdrawalAmount: this.args.withdrawalAmount,
        withdrawalAddress: this.args.withdrawalAddress,
        walletId: this.args.walletId,
        network: this.args.network,
        currencyCode: this.args.currencyCode
      }

      const user = await UserModel.findOne({
        where: { id: userId },
        transaction: sequelizeTransaction
      })

      if (!user.emailVerified) {
        return this.addError('EmailNotVerifiedErrorType', `email: ${email} is not verified`)
      }

      if (!user.isWithdrawEnabled) {
        return this.addError('WithdrawIsNotEnableErrorType', `withdraw: ${email} is not enabled`)
      }

      const userWallet = await WalletModel.findOne({
        where: {
          id: walletObj.walletId,
          ownerId: userId
          // network: walletObj.network
        },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        include: [
          {
            model: CurrencyModel,
            as: 'currency',
            attributes: ['code', 'network']
          }
        ],
        transaction: sequelizeTransaction
      })

      if (!userWallet) {
        return this.addError('NoWalletFoundErrorType')
      }

      if (userWallet.type === 'fiat') {
        return this.addError('FiatCurrencyWithdrawalErrorType')
      }

      const primaryCurrencyWallet = await WalletModel.findOne({
        where: { ownerId: userWallet.ownerId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      if (!primaryCurrencyWallet) {
        return this.addError('PrimaryWalletNotFoundErrorType')
      }

      const primaryCurrency = await CurrencyModel.findOne({
        where: { primary: true }
      })

      if (walletObj.withdrawalAmount > primaryCurrencyWallet.amount) {
        return this.addError('NotEnoughBalanceErrorType')
      }

      const transaction = await PaymentTransactionModel.findOne({
        where: {
          actioneeType: USER_TYPES.USER,
          actioneeId: user.id,
          status: WITHDRAW_REQUEST_STATUS.PENDING,
          sourceWalletId: walletObj.walletId
        },
        transaction: sequelizeTransaction
      })

      if (transaction) {
        return this.addError('WithdrawalRequestAlreadyPendingErrorType')
      }

      const withdrawTransaction = await PaymentTransactionModel.create(
        {
          actioneeType: USER_TYPES.USER,
          actioneeId: user.id,
          // amount: walletObj.withdrawalAmount,
          amount: walletObj.withdrawalAmount,
          // convertedAmount: multiCurrencyAmount.amountInUsd,
          sourceWalletId: walletObj.walletId,
          status: WITHDRAW_REQUEST_STATUS.PENDING,
          paymentMethod: PAYMENT_METHODS.CRYPTO_PAY,
          paymentGateway: PAYMENT_GATEWAY.CRYPTO_PAY,
          transactionType: TRANSACTION_TYPES.WITHDRAW,
          transactionDateTime: moment().format('yyyy-mm-dd:hh:mm:ss'),
          currencyId: userWallet.currencyId,
          primaryWalletId: primaryCurrencyWallet.id,
          chargeCurrency: primaryCurrency.code,
          receivedCurrency: userWallet.currency.code,
          // chargedAmount: multiCurrencyAmount.amountInUsd,
          chargedAmount: walletObj.withdrawalAmount,
          network: walletObj.network
          // receivedAmount: multiCurrencyAmount.amountInCrypto
        },
        {
          transaction: sequelizeTransaction
        }
      )

      const requestDetail = await WithdrawRequestModel.create(
        {
          userId: user.id,
          status: WITHDRAW_REQUEST_STATUS.PENDING,
          walletAddress: walletObj.withdrawalAddress,
          // amount: walletObj.withdrawalAmount,
          amount: walletObj.withdrawalAmount,
          transactionId: withdrawTransaction.transactionId,
          walletId: walletObj.walletId
        },
        {
          transaction: sequelizeTransaction
        }
      )

      await primaryCurrencyWallet.reload({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      // const balancePrimaryWallet = minus(+primaryCurrencyWallet.amount, +multiCurrencyAmount.amountInUsd)
      const balancePrimaryWallet = minus(+primaryCurrencyWallet.amount, +walletObj.withdrawalAmount)
      await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })

      WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
      await sendSlackNotification(`${user.userName} had made a Withdraw of $${walletObj.withdrawalAmount}`, 'purchase')
      return requestDetail
    } catch (error) {
      console.log('Error Response Data:', error.response)
      console.error('Error in WithdrawRequest:', error)
      return this.addError('WithdrawRequestFailed', 'An error occurred while processing the withdrawal request')
    }
  }
}
