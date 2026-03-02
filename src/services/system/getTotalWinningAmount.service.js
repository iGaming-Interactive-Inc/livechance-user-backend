import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:totalWinningAmount'
const CACHE_TTL = 300 // 5 minutes

export default class GetTotalWinningAmountService extends ServiceBase {
  async run () {
    const {
      dbModels: { CrashGameBet: CrashGameBetModel }
    } = this.context
    try {
      // Check cache first to avoid full table SUM on every request
      const cached = await getCachedData(CACHE_KEY)
      if (cached) {
        return { totalWinningAmount: parseFloat(cached) }
      }

      const totalWinningAmount = await CrashGameBetModel.sum('betAmount')

      if (!totalWinningAmount) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      // Cache for 5 minutes
      await setData(CACHE_KEY, String(totalWinningAmount), CACHE_TTL)

      return { totalWinningAmount: totalWinningAmount }
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
