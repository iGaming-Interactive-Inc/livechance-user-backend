import ServiceBase from '../../libs/serviceBase'
import { nanoid } from 'nanoid'

/**
 * it provides service of generating the referral code.
 * @export
 * @class GenerateReferralService
 * @extends {ServiceBase}
 */
export default class GenerateReferralCodeService extends ServiceBase {
  async run () {
    const {
      dbModels: { User: UserModel },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context

    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    })

    if (user.referralCode !== null) {
      return {
        message: 'Referral code already generated',
        user: user.toJSON()
      }
    }
    try {
      user.referralCode = nanoid(10)
      await user.save({ transaction: sequelizeTransaction })
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', `user: ${user}`)
    }

    return { message: 'Referral code generated', user: user.toJSON() }
  }
}
