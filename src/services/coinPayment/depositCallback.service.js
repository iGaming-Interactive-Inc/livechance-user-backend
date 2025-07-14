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
import rateConversionUtils from '../../utils/rateConversion.utils'

const schema = {
  type: 'object',
  properties: {
    txn_id: { type: 'string' },
    amount: { type: 'string' },
    amounti: { type: 'string' },
    currency: { type: 'string' },
    address: { type: 'string' },
    ipn_mode: { type: 'string' },
    ipn_id: { type: 'string' },
    id: { type: 'string' },
    ipn_type: { type: 'string' },
    ipn_version: { type: 'string' },
    merchant: { type: 'string' },
    status: { type: 'string' },
    status_text: { type: 'string' }
  },
  required: ['txn_id', 'merchant', 'address', 'status', 'currency', 'amount', 'amounti']
}

const constraints = ajv.compile(schema)

/**
 * Provides the service to accept the deposit callback from coin payment
 * @export
 * @class DepositCallback
 * @extends {ServiceBase}
 */
export default class DepositCallback extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    const {
      txn_id: txnId,
      amount: paidAmount,
      address: callbackAddress,
      status: callbackStatus,
      status_text: callbackStatusText,
      currency
    } = this.args

    const {
      dbModels: {
        Wallet: WalletModel,
        PaymentTransaction: PaymentTransactionModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const callbackAmount = parseFloat(paidAmount)
    let paymentStatus, responseMessage

    if (txnId && (callbackStatus >= 100 || callbackStatus === 2)) {
      paymentStatus = 'completed'
      // create a transaction and update the wallet
      const wallet = await WalletModel.findOne({
        where: { walletAddress: callbackAddress, ownerType: USER_TYPES.USER },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      if (wallet) {
        const {
          id: walletId,
          ownerId: userId,
          currencyId
        } = wallet

        // conversion will take place here
        const multiCurrencyAmount = await rateConversionUtils(currency, callbackAmount)

        const primaryCurrency = await CurrencyModel.findOne({
          where: { primary: true }
        })

        const primaryCurrencyWallet = await WalletModel.findOne({
          where: { ownerId: userId, primary: true },
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          transaction: sequelizeTransaction
        })

        const transactionObj = {
          actioneeType: USER_TYPES.USER,
          actioneeId: userId,
          amount: callbackAmount,
          convertedAmount: multiCurrencyAmount.amountInUsd,
          targetWalletId: walletId,
          status: TRANSACTION_STATUS.SUCCESS,
          paymentMethod: PAYMENT_METHODS.COIN_PAYMENT,
          paymentGateway: PAYMENT_GATEWAY.COIN_PAYMENT,
          transactionType: TRANSACTION_TYPES.DEPOSIT,
          transactionDateTime: moment().format('yyyy-mm-dd:hh:mm:ss'),
          currencyId,
          isSuccess: true,
          paymentGatewayTxnId: txnId,
          moreDetails: {
            convertFromCurrencyID: currencyId,
            convertFromCurrencyCode: currency,
            convertToCurrencyID: primaryCurrency.id,
            convertToCurrencyCode: primaryCurrency.code,
            convertedAmount: multiCurrencyAmount.amountInUsd,
            amountBTC: multiCurrencyAmount.amountInBtc,
            amountUSD: multiCurrencyAmount.amountInUsd
          },
          primaryWalletId: primaryCurrencyWallet.id
        }

        await PaymentTransactionModel.create(transactionObj, { transaction: sequelizeTransaction })

        // TODO check transaction already exist with same status

        await primaryCurrencyWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
        const balancePrimaryWallet = plus(+primaryCurrencyWallet.amount, +multiCurrencyAmount.amountInUsd)
        await primaryCurrencyWallet.set({ amount: balancePrimaryWallet }).save({ transaction: sequelizeTransaction })

        WalletEmitter.emitUserWalletBalance(primaryCurrencyWallet?.toJSON(), primaryCurrencyWallet.ownerId)
      } else {
        paymentStatus = 'failed'
        responseMessage = 'The  wallet address is not present in our database'
      }
    }

    responseObject.message = responseMessage || callbackStatusText
    responseObject.status = paymentStatus

    return responseObject
  }
}
