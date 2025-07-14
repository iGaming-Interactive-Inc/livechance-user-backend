import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    email: { type: 'string' },
    companyName: { type: 'string' },
    comment: { type: 'string' },
    partnerType: { type: 'string' }
  },
  required: ['firstName', 'lastName', 'email', 'companyName', 'comment', 'partnerType']
}

const constraints = ajv.compile(schema)

export default class CreatePartnerService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        PartnerDetails: PartnerDetailsModel
      },
      sequelizeTransaction
    } = this.context

    const { firstName, lastName, email, companyName, comment, partnerType } = this.args

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    try {
      if (!emailRegex.test(email)) {
        return this.addError(
          'EmailValidationErrorType',
          `email: ${email} is not valid`
        )
      }

      const isEmailAlreadyExist = await PartnerDetailsModel.findOne({ where: { email } })

      if (isEmailAlreadyExist === null) {
        const partnerDetail = await PartnerDetailsModel.create({
          firstName,
          lastName,
          email,
          companyName,
          comment,
          partnerType
        },
        { transaction: sequelizeTransaction })

        return partnerDetail
      } else {
        return this.addError(
          'PartnerAlreadyExistsErrorType',
          `email: ${email} already exist`
        )
      }
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something went wrong')
    }
  }
}
