import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show user details
 * @export
 * @class GetUserDetailService
 * @extends {ServiceBase}
 */
export default class GetDefaultBetSettingsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        AtomicRouletteBetSetting: AtomicRouletteBetSettingModel
      },
      sequelizeTransaction
    } = this.context

    const AtomicRouletteBetSettings = await AtomicRouletteBetSettingModel.findOne({
      where: {
        userId: this.args.userId
      },
      transaction: sequelizeTransaction
    })

    return { AtomicRouletteBetSettings }
  }
}
