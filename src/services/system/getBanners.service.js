import ServiceBase from '../../libs/serviceBase'
import { getCachedData, setData } from '../../helpers/redis.helpers'

const CACHE_KEY = 'system:banners'
const CACHE_TTL = 600 // 10 minutes

/**
 * Provides service to show all banner details
 * @export
 * @class GetAllBannersService
 * @extends {ServiceBase}
 */
export default class GetAllBannersService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Banner: BannerModel
      }
    } = this.context

    // Check cache first
    const cached = await getCachedData(CACHE_KEY)
    if (cached) {
      return JSON.parse(cached)
    }

    const banners = await BannerModel.findAll({
      order: [['id', 'ASC']]
    })

    const result = { banners: banners.map(banner => banner?.toJSON()) || [] }
    await setData(CACHE_KEY, JSON.stringify(result), CACHE_TTL)
    return result
  }
}
