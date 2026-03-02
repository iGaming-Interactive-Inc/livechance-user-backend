import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

export default class GetGameDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: { Game: GameModel }
    } = this.context
    try {
      // Cache game details - rarely changes
      const cacheKey = 'system:gameDetails'
      const cached = await getCachedData(cacheKey)
      if (cached) return JSON.parse(cached)

      const gameDetails = await GameModel.findAll()

      if (!gameDetails.length) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      const result = gameDetails.map(gameDetail => gameDetail?.toJSON()) || []
      await setData(cacheKey, JSON.stringify(result), 600)
      return result
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
