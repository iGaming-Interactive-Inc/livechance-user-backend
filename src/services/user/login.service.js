import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { Op } from 'sequelize'
import speakeasy from 'speakeasy'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import { setData } from '../../helpers/redis.helpers'
import { generateServerSeedHash } from '../../helpers/encryption.helpers'
import { getUserTokenCacheKey } from '../../utils/user.utils'
import { BONUS_STATUS, BONUS_TYPES, DEFAULT_GAME_ID } from '../../libs/constants'
import { generateToken04 } from '../../utils/zegoToken.utils'
import BonusEmitter from '../../socket-resources/emitters/bonus.emitter'

const schema = {
  type: 'object',
  properties: {
    userNameOrEmail: { type: 'string' },
    password: { type: 'string' },
    userToken: { type: 'number' }
  },
  required: ['userNameOrEmail', 'password']
}

const constraints = ajv.compile(schema)

/**
 * it provides service of login for a user
 * @export
 * @class LoginService
 * @extends {ServiceBase}
 */
export default class LoginService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const userObj = {
      userNameOrEmail: this.args.userNameOrEmail?.toLowerCase?.(),
      password: this.args.password,
      userToken: this.args.userToken
    }
    let welcomeBonus = null

    const {
      dbModels: {
        User: UserModel,
        LoginLog: LoginLogModel,
        UserBonus: UserBonusModel,
        Bonus: BonusModel
      }, sequelizeTransaction
    } = this.context

    const whereCondition = {
      [Op.or]: [
        {
          userName: userObj.userNameOrEmail
        },
        {
          email: userObj.userNameOrEmail
        }
      ]
    }

    const user = await UserModel.findOne({ where: whereCondition, transaction: sequelizeTransaction })

    if (!user) return this.addError('UserNotExistsErrorType', `user with email: ${userObj.userNameOrEmail} not found`)

    if (!user.emailVerified) return this.addError('EmailNotVerifiedErrorType', `email: ${userObj.userNameOrEmail} is not verified`)

    if (!user.active) return this.addError('UserNotActiveErrorType', 'User is not active')

    if (!(await bcrypt.compare(userObj.password, user.encryptedPassword))) return this.addError('InvalidCredentialsErrorType', 'Wrong Password')

    const userId = user.id

    if (!user.signInCount) {
      const userBonus = await UserBonusModel.findOne({
        where: { userId, status: BONUS_STATUS.ACTIVE, bonusType: BONUS_TYPES.REGISTRATION },
        include: [
          {
            model: BonusModel,
            required: false,
            as: 'bonus'
          }
        ],
        transaction: sequelizeTransaction
      })
      welcomeBonus = userBonus?.toJSON() || null
    }
    user.signInCount += 1

    user.signInIp =
      (this.context.req.headers['x-forwarded-for'] || '').split(',')[0] ||
      this.context.req.connection.remoteAddress

    user.lastLogin = Date.now()

    await user.save({ transaction: sequelizeTransaction })

    if (user.twoFactorEnabled === true) {
      if (!userObj.userToken) return this.addError('LoginTokenRequireErrorType', 'Required Token')
      const validated = speakeasy.totp.verify({
        secret: user.twoFactorSecretKey,
        encoding: 'base32',
        token: userObj.userToken
      })
      if (!validated) {
        return this.addError('InvalidVerificationTokenErrorType', 'Invalid token')
      }
    }

    const accessToken = await jwt.sign(
      { id: user.id, email: user.email },
      config.get('jwt.loginTokenSecret'),
      { expiresIn: config.get('jwt.loginTokenExpiry') }
    )

    const message = user.twoFactorEnabled ? 'Login Successful with 2fa' : 'User logged in'

    await LoginLogModel.create(
      {
        userId: user.dataValues.id,
        userName: user.userName,
        loginTime: user.dataValues.lastLogin,
        loginIp: user.dataValues.signInIp,
        vipLevel: user.dataValues.vipLevel,
        deviceType: this.context.req.headers['sec-ch-ua-platform']?.replaceAll('"', '')?.replaceAll("'", ''),
        device: this.context.req.headers['sec-ch-ua']?.split(';')?.[0]?.replaceAll('"', '')?.replaceAll("'", '')
      },
      {
        transaction: sequelizeTransaction
      }
    )

    // set token in redis
    const cacheTokenKey = getUserTokenCacheKey(user.id)
    setData(cacheTokenKey, accessToken, config.get('jwt.loginTokenExpiry'))

    // get server seed hash - run all 3 in parallel instead of sequentially
    const [
      { serverSeedHash: rouletteGameServerSeedHash },
      { serverSeedHash: blackJackGameServerSeedHash },
      { serverSeedHash: diceGameServerSeedHash }
    ] = await Promise.all([
      generateServerSeedHash(user.id, DEFAULT_GAME_ID.ROULETTE),
      generateServerSeedHash(user.id, DEFAULT_GAME_ID.BLACKJACK),
      generateServerSeedHash(user.id, DEFAULT_GAME_ID.DICE)
    ])

    const APP_ID = config.get('zegocloud.appId')
    const ZEGO_SECRET_KEY = config.get('zegocloud.secretKey')
    const payload = ''
    const zegocloudToken = generateToken04(APP_ID, userId, ZEGO_SECRET_KEY, 3600, payload)

    return {
      accessToken,
      serverSeedHash: { rouletteGameServerSeedHash, blackJackGameServerSeedHash, diceGameServerSeedHash },
      message,
      user: user.toJSON(),
      zegocloudToken,
      ...(welcomeBonus ? { welcomeBonus } : {})
    }
  }
}
