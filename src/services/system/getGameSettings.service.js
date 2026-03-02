import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:gameSettings'
const CACHE_TTL = 600 // 10 minutes

export default class GetGameSettingsService extends ServiceBase {
  async run () {
    const {
      dbModels: { GameSetting: GameSettingModel }
    } = this.context
    try {
      // Check cache first
      const cached = await getCachedData(CACHE_KEY)
      if (cached) {
        return JSON.parse(cached)
      }

      const gameSettings = await GameSettingModel.findAll()

      if (!gameSettings.length) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      const result = gameSettings.map(gameSetting => gameSetting?.toJSON()) || []
      await setData(CACHE_KEY, JSON.stringify(result), CACHE_TTL)
      return result
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
