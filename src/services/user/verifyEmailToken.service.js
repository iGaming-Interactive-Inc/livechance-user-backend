import { Op } from 'sequelize'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { USER_TYPES, DEFAULT_GAME_ID } from '../../libs/constants'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { generateServerSeedHash } from '../../helpers/encryption.helpers'
import { getUserTokenCacheKey } from '../../utils/user.utils'
import { setData } from '../../helpers/redis.helpers'
import DistributeRegistrationBonusService from '../bonus/distributeRegistrationBonus.service'
import CustomerRequest from '../breezePay/breezeCustomer.service'

const schema = {
  type: 'object',
  properties: {
    id: {
      type: 'integer'
    },
    token: {
      type: 'string'
    },
    userType: {
      type: 'string'
    }
  },
  required: ['id', 'token']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to verify email token
 * @export
 * @class VerifyEmailTokenService
 * @extends {ServiceBase}
 */
export default class VerifyEmailTokenService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel, UserToken: UserTokenModel, Host: HostModel },
      sequelizeTransaction
    } = this.context
    const userObj = {
      token: this.args.token,
      id: this.args.id,
      userType: this.args.userType
    }
    const currentDate = new Date()
    const expirationDate = new Date(
      currentDate.setHours(currentDate.getHours() - 3)
    )
    const validToken = await UserTokenModel.findOne({
      where: {
        [Op.and]: [
          { userId: userObj.id },
          { actioneeType: userObj.userType ?? USER_TYPES.USER },
          { tokenType: 'email' },
          { token: userObj.token },
          { updatedAt: { [Op.gt]: expirationDate } }
        ]
      },
      transaction: sequelizeTransaction
    })
    if (!validToken) {
      return this.addError('InvalidVerificationTokenErrorType', 'Token is not valid')
    }
    if (userObj.userType === USER_TYPES.HOST) {
      const host = await HostModel.findOne({ where: { id: userObj.id }, transaction: sequelizeTransaction })

      if (!host) {
        return this.addError('UserNotExistsErrorType', 'User not found')
      }

      await UserTokenModel.destroy({
        where: {
          [Op.and]: [{ userId: userObj.id }, { token: userObj.token }, { tokenType: 'email' }]
        },
        transaction: sequelizeTransaction
      })
      await host.update(
        { emailVerified: true },
        { transaction: sequelizeTransaction }
      )
      const accessToken = await jwt.sign(
        { id: host.id, email: host.email },
        config.get('jwt.loginTokenSecret'),
        { expiresIn: config.get('jwt.loginTokenExpiry') }
      )
      const cacheTokenKey = getUserTokenCacheKey(host.id)
      setData(cacheTokenKey, accessToken, config.get('jwt.loginTokenExpiry'))
      const { serverSeedHash: rouletteGameServerSeedHash } = await generateServerSeedHash(host.id, DEFAULT_GAME_ID.ROULETTE)
      const { serverSeedHash: blackJackGameServerSeedHash } = await generateServerSeedHash(host.id, DEFAULT_GAME_ID.BLACKJACK)
      const { serverSeedHash: diceGameServerSeedHash } = await generateServerSeedHash(host.id, DEFAULT_GAME_ID.DICE)
      return { message: 'user email verified', email: host.email, accessToken, user: host.toJSON(), serverSeedHash: { rouletteGameServerSeedHash, blackJackGameServerSeedHash, diceGameServerSeedHash } }
    }

    const user = await UserModel.findOne({
      where: { id: userObj.id },
      transaction: sequelizeTransaction
    })

    await UserTokenModel.destroy({
      where: {
        [Op.and]: [{ userId: userObj.id }, { token: userObj.token }, { tokenType: 'email' }]
      },
      transaction: sequelizeTransaction
    })

    if (!user) {
      return this.addError('UserNotExistsErrorType', 'User not found')
    }
    await user.update(
      {
        emailVerified: true,
        signInCount: 1
      },
      {
        individualHooks: true,
        transaction: sequelizeTransaction
      }
    )
    const accessToken = await jwt.sign(
      { id: user.id, email: user.email },
      config.get('jwt.loginTokenSecret'),
      { expiresIn: config.get('jwt.loginTokenExpiry') }
    )
    const cacheTokenKey = getUserTokenCacheKey(user.id)
    setData(cacheTokenKey, accessToken, config.get('jwt.loginTokenExpiry'))

    // Bonus can be given after email verification if you want
    try {
      await DistributeRegistrationBonusService.execute({ userId: user.id }, this.context)
    } catch (error) {
      console.log('Error distributing registration bonus:', error)
      return this.addError('BonusDistributionErrorType', 'Failed to distribute bonus')
    }

    // Creating Customer Id for Breeze Cash Integration
    try {
      await CustomerRequest.execute({ userId: user.id }, this.context)
    } catch (error) {
      console.log('Error creating customer ID:', error)
      return this.addError('CustomerCreationErrorType', 'Failed to create customer ID')
    }

    const { serverSeedHash: rouletteGameServerSeedHash } = await generateServerSeedHash(user.id, DEFAULT_GAME_ID.ROULETTE)
    const { serverSeedHash: blackJackGameServerSeedHash } = await generateServerSeedHash(user.id, DEFAULT_GAME_ID.BLACKJACK)
    const { serverSeedHash: diceGameServerSeedHash } = await generateServerSeedHash(user.id, DEFAULT_GAME_ID.DICE)
    return { message: 'user email verified', email: user.email, accessToken, user: user.toJSON(), serverSeedHash: { rouletteGameServerSeedHash, blackJackGameServerSeedHash, diceGameServerSeedHash } }
  }
}
