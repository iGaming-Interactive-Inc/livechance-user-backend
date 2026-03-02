import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:allCms'
const CACHE_TTL = 600 // 10 minutes

/**
 * Provides service to show all cms details
 * @export
 * @class GetAllCmsService
 * @extends {ServiceBase}
 */
export default class GetAllCmsService extends ServiceBase {
  async run () {
    const {
      dbModels: { Cms: CmsModel }
    } = this.context

    try {
      // Check cache first
      const cached = await getCachedData(CACHE_KEY)
      if (cached) {
        return JSON.parse(cached)
      }

      const allCms = await CmsModel.findAll({
        where: { active: true }
      })

      const result = {
        cms: allCms.map(cms => cms?.toJSON()) || []
      }
      await setData(CACHE_KEY, JSON.stringify(result), CACHE_TTL)
      return result
    } catch (error) {
      return this.addError('RecordNotFoundErrorType', 'Record Not Found')
    }
  }
}
