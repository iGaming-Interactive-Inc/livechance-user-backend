import ServiceBase from '../../libs/serviceBase'

export default class GetStreamerUsdBalanceService extends ServiceBase {
  async run () {
    const {
      dbModels: { Wallet: WalletModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const wallet = await WalletModel.findOne({
      where: { ownerId: userId, currencyId: 3 },
      transaction: sequelizeTransaction
    })

    if (!wallet) {
      return this.addError('NoWalletFoundErrorType', 'USD wallet not found for this user')
    }

    return { balance: wallet.amount }
  }
}
