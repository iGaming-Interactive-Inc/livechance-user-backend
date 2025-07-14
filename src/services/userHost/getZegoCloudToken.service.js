import ServiceBase from '../../libs/serviceBase'
import { generateToken04 } from '../../utils/zegoToken.utils'
import config from '../../configs/app.config'

export default class GetZegoCloudTokenService extends ServiceBase {
  async run () {
    const {
      auth: { id: userId }
    } = this.context
    const APP_ID = config.get('zegocloud.appId')
    const ZEGO_SECRET_KEY = config.get('zegocloud.secretKey')

    const payload = ''
    const zegocloudToken = generateToken04(APP_ID, userId, ZEGO_SECRET_KEY, 3600, payload)

    return {
      zegocloudToken
    }
  }
}
