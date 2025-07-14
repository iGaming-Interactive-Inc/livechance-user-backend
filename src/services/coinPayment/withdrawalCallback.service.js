import { plus } from 'number-precision'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { EMAIL_TEMPLATE_CATEGORY, TRANSACTION_STATUS } from '../../libs/constants'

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
  required: []
}

const constraints = ajv.compile(schema)

/**
 * Provides the service to the coin payment withdrawal callback
 * @export
 * @class WithdrawalCallbackService
 * @extends {ServiceBase}
 */
export default class WithdrawalCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const responseObject = {}

    const {
      dbModels: { Wallet: WalletModel, PaymentTransaction: PaymentTransactionModel, CrmTemplate: CrmTemplateModel, User: UserModel, Currency: CurrencyModel },
      sequelizeTransaction
    } = this.context
    const {
      id: coinPaymentId,
      status: withdrawStatus,
      amount: withdrawAmount,
      status_text: statusText
    } = this.args

    let paymentStatus
    // let crmTemplateId

    if (coinPaymentId) {
      // create a transaction and update the wallet
      paymentStatus = withdrawStatus === '2' ? 'success' : 'failed'
      const transaction = await PaymentTransactionModel.findOne({
        where: { paymentGatewayTxnId: coinPaymentId },
        transaction: sequelizeTransaction
      })

      if (!transaction) {
        return
      }

      const walletInfo = await WalletModel.findOne({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { id: transaction.sourceWalletId },
        include: [
          {
            attributes: ['code'],
            model: CurrencyModel,
            as: 'currency'
          }
        ],
        transaction: sequelizeTransaction
      })

      if (!walletInfo) {
        this.addError('NoWalletFoundErrorType', 'Wallet not found.')
        return
      }

      if (paymentStatus === 'failed') {
        transaction.status = TRANSACTION_STATUS.FAILED
        transaction.comments = 'The withdrawal has been failed'
        await transaction.save({ transaction: sequelizeTransaction })

        walletInfo.amount = plus(walletInfo.amount, withdrawAmount)
        walletInfo.save({ transaction: sequelizeTransaction })

        WalletEmitter.emitUserWalletBalance(walletInfo?.toJSON(), walletInfo.ownerId)

        const crmTemplate = await CrmTemplateModel.findOne({
          where: {
            category: EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_FAILED
          },
          transaction: sequelizeTransaction
        })

        if (!crmTemplate) {
          this.addError('SomethingWentWrongErrorType', 'Email template not found.')
          return
        }

        // crmTemplateId = crmTemplate.id
      } else {
        transaction.status = TRANSACTION_STATUS.SUCCESS
        transaction.comments = 'The withdrawal is successful'
        transaction.save({ transaction: sequelizeTransaction })

        const crmTemplate = await CrmTemplateModel.findOne({
          where: {
            category: EMAIL_TEMPLATE_CATEGORY.WITHDRAW_REQUEST_SUCCESS
          },
          transaction: sequelizeTransaction
        })

        if (!crmTemplate) {
          this.addError('SomethingWentWrongErrorType', 'Email template not found.')
          return
        }

        // crmTemplateId = crmTemplate.id
      }

      await UserModel.findOne({
        where: { id: walletInfo.ownerId },
        attributes: ['userName', 'email'],
        transaction: sequelizeTransaction
      })

      // const emailData = {
      //   name: user.userName || 'User',
      //   amount: withdrawAmount,
      //   currencyCode: walletInfo.currency.code
      // }

      // await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
      //   email: user.email,
      //   crmId: crmTemplateId,
      //   emailDynamicData: emailData
      // })
    }

    responseObject.message = statusText || 'Completed'
    responseObject.status = paymentStatus === 'success' ? 200 : 403

    return responseObject
  }
}
