import { createAccessToken } from '../../helpers/kycVerification.helpers'
import ServiceBase from '../../libs/serviceBase'

/**
  This service is used to create access token for sumsub
  @export
  @class GameLaunchService
  @extends {ServiceBase}
  */
export default class CreateAccessToken extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const user = await UserModel.findOne({
      where: {
        id: userId
      },
      transaction: sequelizeTransaction
    })

    try {
      const response = await createAccessToken({ externalUserId: user.id, levelName: 'basic-kyc-level', ttlInSecs: 1200 })
      return response
    } catch (error) {
      this.addError('InternalServerErrorType', error)
    }
  }
}
