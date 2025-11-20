import APIError from '../../../errors/api.error'
import { PAYMENT_METHODS, TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
// import sendSlackNotification from '../../betterStack/slackNotifier.service'

// const constraints = {
//   gameId: {
//     type: 'number'
//   },
//   userWallet: {
//     type: 'object'
//   },
//   betData: {
//     type: 'object'
//   },
//   debitTransaction: {
//     type: 'object'
//   }
// }

/**
 * @export
 * @class CreateCreditTransactionService
 * @extends {ServiceBase}
 */
export default class CreateCreditTransactionService extends ServiceBase {
  // get constraints() {
  //   return constraints
  // }

  async run () {
    const {
      dbModels: {
        Transaction: TransactionModel
      },
      sequelizeTransaction
    } = this.context

    const {
      betData,
      gameId,
      userWallet,
      debitTransaction
    } = this.args

    let transactionData
    const transactionType = betData.transactionType ? betData.transactionType : TRANSACTION_TYPES.WIN

    try {
      // if (betData?.winningAmount && +betData?.winningAmount >= 25 && transactionType === TRANSACTION_TYPES.WIN) {
      //   await sendSlackNotification(`You won the amount $${betData.winningAmount}`, 'activity')
      // }
      // Creating credit transaction entry for bet
      transactionData = await TransactionModel.create({
        actioneeId: betData.userId,
        actioneeType: USER_TYPES.USER,
        targetWalletId: userWallet.id,
        amount: +betData.winningAmount,
        betId: betData.id,
        gameId,
        transactionType,
        success: true,
        paymentMethod: PAYMENT_METHODS.GAME,
        transactionId: `${PAYMENT_METHODS.GAME}-${transactionType}-${gameId}-${betData.id}`,
        debitTransactionId: debitTransaction.transactionId,
        status: TRANSACTION_STATUS.SUCCESS,
        currencyId: betData.currencyId
      }, { transaction: sequelizeTransaction })
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }

    return transactionData
  }
}
