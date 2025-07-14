import { minus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import config from '../../configs/app.config'
import ajv from '../../libs/ajv'
import moment from 'moment'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

import {
  WITHDRAW_REQUEST_STATUS,
  TRANSACTION_TYPES,
  USER_TYPES,
  PAYMENT_METHODS,
  EMAIL_TEMPLATE_CATEGORY,
  PAYMENT_GATEWAY
} from '../../libs/constants'
import rateConversionUtils from '../../utils/rateConversion.utils'

const schema = {
  type: 'object',
  properties: {
    withdrawalAmount: { type: 'number', exclusiveMinimum: 0 },
    withdrawalAddress: { type: 'string' },
    walletId: { type: 'number' }
  },
  required: ['withdrawalAmount', 'withdrawalAddress', 'walletId']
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
    const {
      // req: { headers: { language, authorization } },
      dbModels: {
        User: UserModel,
        WithdrawRequest: WithdrawRequestModel,
        PaymentTransaction: PaymentTransactionModel,
        Wallet: WalletModel,
        CrmTemplate: CrmTemplateModel,
        Currency: CurrencyModel
      },
      auth: { id: userId, email },
      sequelizeTransaction
    } = this.context

    const walletObj = {
      withdrawalAmount: this.args.withdrawalAmount,
      withdrawalAddress: this.args.withdrawalAddress,
      walletId: this.args.walletId
    }

    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    })

    // If the user email is not verified he can not withdraw the amount.
    if (!user.emailVerified) {
      return this.addError('EmailNotVerifiedErrorType', `email: ${email} is not verified`)
    }

    const userWallet = await WalletModel.findByPk(walletObj.walletId, {
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      include: [
        {
          attributes: ['code'],
          model: CurrencyModel,
          as: 'currency'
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

    // conversion will take place
    const multiCurrencyAmount = await rateConversionUtils(userWallet.currency.code, walletObj.withdrawalAmount)

    // Check if the wallet amount is greater than the withdrawal amount check
    if (multiCurrencyAmount.amountInUsd > primaryCurrencyWallet.amount) {
      return this.addError('NotEnoughBalanceErrorType')
    }

    // Check withdrawal request already pending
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

    // Creating a transaction before deducting amount from the wallet
    const withdrawTransaction = await PaymentTransactionModel.create(
      {
        actioneeType: USER_TYPES.USER,
        actioneeId: user.id,
        amount: walletObj.withdrawalAmount,
        convertedAmount: multiCurrencyAmount.amountInUsd,
        sourceWalletId: walletObj.walletId,
        status: WITHDRAW_REQUEST_STATUS.PENDING,
        paymentMethod: PAYMENT_METHODS.COIN_PAYMENT,
        paymentGateway: PAYMENT_GATEWAY.COIN_PAYMENT,
        transactionType: TRANSACTION_TYPES.WITHDRAW,
        transactionDateTime: moment().format('yyyy-mm-dd:hh:mm:ss'),
        currencyId: userWallet.currencyId,
        moreDetails: {
          convertFromCurrencyID: userWallet.currencyId,
          convertFromCurrencyCode: userWallet.currency.code,
          convertToCurrencyID: primaryCurrency.id,
          convertToCurrencyCode: primaryCurrency.code,
          convertedAmount: multiCurrencyAmount.amountInUsd,
          amountBTC: multiCurrencyAmount.amountInBtc,
          amountUSD: multiCurrencyAmount.amountInUsd
        },
        primaryWalletId: primaryCurrencyWallet.id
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
        amount: walletObj.withdrawalAmount,
        transactionId: withdrawTransaction.transactionId,
        walletId: walletObj.walletId
      },
      {
        transaction: sequelizeTransaction
      }
    )

    await primaryCurrencyWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
    const balancePrimaryWallet = minus(+primaryCurrencyWallet.amount, +multiCurrencyAmount.amountInUsd)
    await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })

    // verify user email
    const crmTemplate = await CrmTemplateModel.findOne({
      where: {
        category: EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_INITIATED
      },
      transaction: sequelizeTransaction
    })

    if (!crmTemplate) {
      this.addError('SomethingWentWrongErrorType', 'Email template not found.')
      return
    }

    const emailData = {
      email: user.email,
      name: user.userName || 'User',
      amount: walletObj.withdrawalAmount,
      currencyCode: userWallet.currency.code
    }

    await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
      email: user.email,
      crmId: crmTemplate.id,
      emailDynamicData: emailData
    })

    WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)

    return requestDetail
  }
}
