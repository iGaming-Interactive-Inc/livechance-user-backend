import ServiceBase from '../../libs/serviceBase'

export default class GetHostDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Host: HostModel,
        HostWallet: HostWalletModel,
        Currency: CurrencyModel
      },
      auth: { id: hostId },
      sequelizeTransaction
    } = this.context

    const hostDetail = await HostModel.findOne({
      where: { id: hostId },
      include:
        [{
          model: HostWalletModel,
          required: false,
          as: 'hostWallets',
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
    if (!hostDetail) return this.addError('HostNotFoundErrorType', `HostId ${hostId}`)

    return { result: hostDetail }
  }
}
