import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:allCurrencies'
const CACHE_TTL = 600 // 10 minutes

export default class GetAllCurrencyService extends ServiceBase {
  async run () {
    const {
      dbModels: { Currency: CurrencyModel }
    } = this.context
    try {
      // Check cache first
      const cached = await getCachedData(CACHE_KEY)
      if (cached) {
        return JSON.parse(cached)
      }

      const currencies = await CurrencyModel.findAll()

      if (!currencies.length) {
        return this.addError('RecordNotFoundErrorType', 'Record Not Found')
      }

      const result = currencies.map(currency => currency?.toJSON()) || []
      await setData(CACHE_KEY, JSON.stringify(result), CACHE_TTL)
      return result
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
