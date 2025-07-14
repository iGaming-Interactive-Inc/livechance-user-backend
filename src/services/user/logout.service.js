import { removeData } from '../../helpers/redis.helpers'
import { DEFAULT_GAME_ID } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { getUserTokenCacheKey, getServerSeedCacheKey } from '../../utils/user.utils'

/**
 * Provides service to log the user out
 * @export
 * @class LogoutService
 * @extends {ServiceBase}
 */
export default class LogoutService extends ServiceBase {
  async run () {
    const {
      dbModels: { User: UserModel },
      auth: { id: userId }
    } = this.context

    const user = await UserModel.findOne({ where: { id: userId } })

    // delete token from redis
    // const cacheTokenKey = getUserTokenCacheKey(user.id)
    const reddisCacheTokenKeys = [getUserTokenCacheKey(user.id), getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.BLACKJACK), getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.ROULETTE), getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.DICE)]
    reddisCacheTokenKeys.forEach(reddisCacheTokenKey => {
      removeData(reddisCacheTokenKey)
    })

    await user.save()
    return { Id: user.id, message: 'Logout successfully' }
  }
}
