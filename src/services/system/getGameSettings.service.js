import ServiceBase from '../../libs/serviceBase'

export default class GetGameSettingsService extends ServiceBase {
  async run () {
    const {
      dbModels: { GameSetting: GameSettingModel }
    } = this.context
    try {
      const gameSettings = await GameSettingModel.findAll()

      if (!gameSettings.length) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      return gameSettings.map(gameSetting => gameSetting?.toJSON()) || []
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
