import ServiceBase from '../../libs/serviceBase'

export default class GetAllProvidersService extends ServiceBase {
  async run () {
    const {
      dbModels: { GameProvider: GameProviderModel }
    } = this.context
    try {
      const providersList = await GameProviderModel.findAndCountAll()

      if (!providersList.count) {
        return { rows: [], count: 0 }
      }

      return providersList
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
