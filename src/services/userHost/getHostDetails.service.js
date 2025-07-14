import ServiceBase from '../../libs/serviceBase'

export default class GetHostDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const userDetail = await UserModel.findOne({
      where: { id: userId },
      include:
        [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [
            {
              model: CurrencyModel,
              required: false,
              as: 'currency'
            }
          ]
        }],
      transaction: sequelizeTransaction
    })
    console.log('userDetail----', userDetail)
    if (!userDetail) return this.addError('UserNotFoundErrorType', `userId ${userId}`)

    return { result: userDetail }
  }
}
