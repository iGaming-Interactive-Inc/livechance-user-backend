import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:totalBets'
const CACHE_TTL = 300 // 5 minutes

export default class GetTotalBetsService extends ServiceBase {
  async run () {
    const {
      dbModels: { CrashGameBet: CrashGameBetModel }
    } = this.context
    try {
      // Check cache first to avoid full table COUNT on every request
      const cached = await getCachedData(CACHE_KEY)
      if (cached) {
        return { totalBets: parseInt(cached, 10) }
      }

      const totalBets = await CrashGameBetModel.count()

      if (!totalBets) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      // Cache the result for 5 minutes
      await setData(CACHE_KEY, String(totalBets), CACHE_TTL)

      return { totalBets: totalBets }
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
