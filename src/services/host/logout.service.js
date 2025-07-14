import { removeData } from '../../helpers/redis.helpers'
import ServiceBase from '../../libs/serviceBase'
import { getHostTokenCacheKey } from '../../utils/user.utils'

/**
 * Provides service to log the user out
 * @export
 * @class LogoutService
 * @extends {ServiceBase}
 */
export default class HostLogoutService extends ServiceBase {
  async run () {
    const {
      dbModels: { Host: HostModel },
      auth: { id: hostId }
    } = this.context

    const host = await HostModel.findOne({ where: { id: hostId } })

    // delete token from redis
    const reddisCacheTokenKeys = getHostTokenCacheKey(host.id)
    removeData(reddisCacheTokenKeys)

    await host.save()
    return { Id: host.id, message: 'Logout successfully' }
  }
}
