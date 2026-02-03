import { createAccessToken } from '../../helpers/kycVerification.helpers'
import ServiceBase from '../../libs/serviceBase'
import config from '../../configs/app.config'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    levelName: {
      type: 'string',
      enum: ['basic-kyc-level', 'advanced-kyc-level']
    }
  },
  required: ['levelName']
}

const constraints = ajv.compile(schema)

export default class CreateAccessToken extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    })
    console.log('USER ID:', user.id)

    try {
      let externalUserId = String(user.id)
      const levelName = this.args.levelName || 'basic-kyc-level'
      const secretKey = config.get('kyc_verification.sumsub_secret_key')
      const appToken = config.get('kyc_verification.sumsub_app_token')
      if (levelName === 'basic-kyc-level') {
        externalUserId = `basic-${externalUserId}`
      } else if (levelName === 'advanced-kyc-level') {
        externalUserId = `advanced-${externalUserId}`
      }

      const response = await createAccessToken({
        externalUserId,
        levelName,
        ttlInSecs: 1800, // 30 minutes - increased from 600 (10 minutes)
        secretKey,
        appToken
      })

      console.log('Access Token Response:', response)
      return response
    } catch (error) {
      console.error('Error in createAccessToken service:', error)
      this.addError('InternalServerErrorType', error)
    }
  }
}
