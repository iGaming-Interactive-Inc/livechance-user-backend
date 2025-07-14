import ServiceBase from '../../../libs/serviceBase'

export default class GetTipsTransactionsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        TipsTransaction: TipsTransactionModel
      },
      auth: { id: userId }
    } = this.context

    const tipsTransactions = await TipsTransactionModel.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']]
    })
    return { result: tipsTransactions, successful: true, errors: [] }
  }
}
