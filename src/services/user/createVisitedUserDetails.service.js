import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    email: { type: 'string' },
    promoCode: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service for the visited user email or promo code gather
 * @export
 * @class CreateVisitedUserDetailsService
 * @extends {ServiceBase}
 */
export default class CreateVisitedUserDetailsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { VisitedUserDetails: VisitedUserDetailsModel },
      sequelizeTransaction
    } = this.context

    const { email, promoCode } = this.args

    await VisitedUserDetailsModel.create({
      email,
      promoCode
    },
    {
      transaction: sequelizeTransaction
    })

    return {
      message: 'Email Recorded'
    }
  }
}
