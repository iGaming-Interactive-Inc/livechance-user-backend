import bcrypt from 'bcrypt'
// Perf: import crypto directly — server seed generation is inlined to avoid 3x Redis getTTL roundtrips
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { Op } from 'sequelize'
import speakeasy from 'speakeasy'
import ajv from '../../libs/ajv'
import config from '../../configs/app.config'
import ServiceBase from '../../libs/serviceBase'
import { setData } from '../../helpers/redis.helpers'
// Perf: import getServerSeedCacheKey directly — no longer calling generateServerSeedHash helper
import { getUserTokenCacheKey, getServerSeedCacheKey } from '../../utils/user.utils'
// Perf: import SALT_ROUNDS to re-hash old high-cost passwords on successful login
import { BONUS_STATUS, BONUS_TYPES, DEFAULT_GAME_ID, SALT_ROUNDS } from '../../libs/constants'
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

    // Perf: re-hash password at lower cost if it was hashed with higher rounds (e.g. 15 → 10)
    // bcrypt.compare() uses the cost embedded in the hash, so old 15-round hashes take ~3.5s
    // After re-hashing at 10 rounds, subsequent logins for this user will take ~100ms
    const currentRounds = bcrypt.getRounds(user.encryptedPassword)
    let rehashPromise = Promise.resolve()
    if (currentRounds > SALT_ROUNDS) {
      rehashPromise = bcrypt.hash(userObj.password, SALT_ROUNDS).then(newHash => {
        user.encryptedPassword = newHash
      })
    }

    const userId = user.id

    // Perf: run welcome bonus check in parallel with user update instead of sequentially
    const welcomeBonusPromise = !user.signInCount
      ? UserBonusModel.findOne({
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
      : Promise.resolve(null)

    user.signInCount += 1

    user.signInIp =
      (this.context.req.headers['x-forwarded-for'] || '').split(',')[0] ||
      this.context.req.connection.remoteAddress

    user.lastLogin = Date.now()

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

    // Perf: jwt.sign is sync when no callback is provided — avoid unnecessary async overhead
    const accessToken = jwt.sign(
      { id: user.id, email: user.email },
      config.get('jwt.loginTokenSecret'),
      { expiresIn: config.get('jwt.loginTokenExpiry') }
    )

    const message = user.twoFactorEnabled ? 'Login Successful with 2fa' : 'User logged in'

    // Perf: get token expiry once and reuse — avoids 3x Redis getTTL roundtrips in generateServerSeedHash
    const tokenExpiry = config.get('jwt.loginTokenExpiry')
    const cacheTokenKey = getUserTokenCacheKey(user.id)

    // Perf: generate server seeds inline — avoids 3x getTTL Redis calls since we already know the expiry
    const serverSeeds = [DEFAULT_GAME_ID.ROULETTE, DEFAULT_GAME_ID.BLACKJACK, DEFAULT_GAME_ID.DICE].map(gameId => {
      const serverSeed = crypto.randomBytes(16).toString('hex')
      const serverSeedHash = crypto.createHash('sha256').update(serverSeed).digest('hex')
      return { gameId, serverSeed, serverSeedHash }
    })

    const APP_ID = config.get('zegocloud.appId')
    const ZEGO_SECRET_KEY = config.get('zegocloud.secretKey')
    const zegocloudToken = generateToken04(APP_ID, userId, ZEGO_SECRET_KEY, 3600, '')

    // Perf: run all DB writes + Redis writes in parallel instead of sequentially
    // rehashPromise must resolve before user.save() to persist the new password hash
    await rehashPromise
    const [userBonus] = await Promise.all([
      // Resolve welcome bonus promise started earlier
      welcomeBonusPromise,
      // Save user sign-in count, IP, last login
      user.save({ transaction: sequelizeTransaction }),
      // Create login log entry
      LoginLogModel.create(
        {
          userId: user.dataValues.id,
          userName: user.userName,
          loginTime: user.dataValues.lastLogin,
          loginIp: user.dataValues.signInIp,
          vipLevel: user.dataValues.vipLevel,
          deviceType: this.context.req.headers['sec-ch-ua-platform']?.replaceAll('"', '')?.replaceAll("'", ''),
          device: this.context.req.headers['sec-ch-ua']?.split(';')?.[0]?.replaceAll('"', '')?.replaceAll("'", '')
        },
        { transaction: sequelizeTransaction }
      ),
      // Set auth token in Redis
      setData(cacheTokenKey, accessToken, tokenExpiry),
      // Set all 3 server seeds in Redis in parallel
      ...serverSeeds.map(({ gameId, serverSeed }) =>
        setData(getServerSeedCacheKey(user.id, gameId), serverSeed, tokenExpiry)
      )
    ])

    welcomeBonus = userBonus?.toJSON() || null

    return {
      accessToken,
      serverSeedHash: {
        rouletteGameServerSeedHash: serverSeeds[0].serverSeedHash,
        blackJackGameServerSeedHash: serverSeeds[1].serverSeedHash,
        diceGameServerSeedHash: serverSeeds[2].serverSeedHash
      },
      message,
      user: user.toJSON(),
      zegocloudToken,
      ...(welcomeBonus ? { welcomeBonus } : {})
    }
  }
}
