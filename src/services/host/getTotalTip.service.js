import ServiceBase from '../../libs/serviceBase'

export default class GetTotalTipService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Host: HostModel,
        Tip: TipModel
      },
      auth: { id: hostId }
    } = this.context

    try {
      const host = await HostModel.findByPk(hostId)
      if (!host) return this.addError('HostNotFoundErrorType', `HostId ${hostId}`)

      const totalTip = await TipModel.sum('tipAmount', {
        where: {
          hostId
        }
      })
      return { result: totalTip }
    } catch (error) {
      return this.addError('GetTotalTipErrorType', error.message)
    }
  }
}
