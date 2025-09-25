import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show user details
 * @export
 * @class Get Player Default Details
 * @extends {ServiceBase}
 */
export default class GetPlayerDefaultDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        AtomicRoulettePlayerBetSetting: PlayerBetSettingModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const AtomicRouletteBetSettings = await PlayerBetSettingModel.findOne({
      where: { userId: userId },
      transaction: sequelizeTransaction
    })
    if (AtomicRouletteBetSettings) {
      return AtomicRouletteBetSettings
    }

    return {
      message: 'No data found for given user'
    }

  }
}
