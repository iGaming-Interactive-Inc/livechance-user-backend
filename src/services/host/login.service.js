import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { Op } from 'sequelize'
import config from '../../configs/app.config'
import { setData } from '../../helpers/redis.helpers'
import ServiceBase from '../../libs/serviceBase'
import { getHostTokenCacheKey } from '../../utils/user.utils'
import { generateToken04 } from '../../utils/zegoToken.utils'

export default class HostLoginService extends ServiceBase {
  async run () {
    const hostObj = {
      userNameOrEmail: this.args.userNameOrEmail?.toLowerCase?.(),
      password: this.args.password,
      userToken: this.args.userToken
    }
    const {
      dbModels: {
        Host: HostModel
      }
    } = this.context

    const whereCondition = {
      [Op.or]: [
        { userName: hostObj.userNameOrEmail },
        { email: hostObj.userNameOrEmail }
      ]
    }

    const host = await HostModel.findOne({ where: whereCondition })
    if (!host) return this.addError('InvalidCredentialsErrorType')

    // TODO: uncomment this code when email verification is implemented
    if (!host.emailVerified) return this.addError('EmailNotVerifiedErrorType', `email: ${hostObj.userNameOrEmail} is not verified`)

    if (!(await bcrypt.compare(hostObj.password, host.encryptedPassword))) return this.addError('InvalidCredentialsErrorType', 'Wrong Password')

    // generate the access token
    const accessToken = jwt.sign(
      { id: host.id, email: host.email },
      config.get('jwt.loginTokenSecret'),
      { expiresIn: config.get('jwt.loginTokenExpiry') }
    )
    // set token in redis
    const cacheTokenKey = getHostTokenCacheKey(host.id)
    setData(cacheTokenKey, accessToken, config.get('jwt.loginTokenExpiry'))

    const APP_ID = config.get('zegocloud.appId')
    const ZEGO_SECRET_KEY = config.get('zegocloud.secretKey')
    const userId = host.id
    const payload = ''
    const zegocloudToken = generateToken04(APP_ID, userId, ZEGO_SECRET_KEY, 3600, payload)

    return { accessToken, host, message: 'Login Successful', zegocloudToken }
  }
}
