
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import { generateToken04 } from '../../utils/zegoToken.utils'
export default class GenerateZegoTokenService extends ServiceBase {
  async run () {
    const {
      auth: { id: userId }
    } = this.context
    const APP_ID = config.get('zegocloud.appId')
    const ZEGO_SECRET_KEY = config.get('zegocloud.secretKey')
    const payload = ''
    const zegocloudToken = generateToken04(APP_ID, userId, ZEGO_SECRET_KEY, 86400000, payload)

    return { zegocloudToken }
  }
}
