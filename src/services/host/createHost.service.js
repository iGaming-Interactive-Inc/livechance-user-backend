import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import bcrypt from 'bcrypt'
import { v4 as uuid } from 'uuid'
import { EMAIL_TEMPLATE_CATEGORY, USER_TYPES } from '../../libs/constants'
import config from '../../configs/app.config'
import axios from 'axios'

const schema = {
  type: 'object',
  properties: {
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    userName: { type: 'string' },
    phone: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string' },
    dateOfBirth: { type: 'string' },
    countryCode: { type: 'string' },
    active: { type: 'boolean' },
    emailVerified: { type: 'boolean' }
  },
  required: ['email', 'userName', 'password']
}

const constraints = ajv.compile(schema)

export default class CreateHostService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Host: HostModel,
        Currency: CurrencyModel,
        HostWallet: HostWalletModel,
        CrmTemplate: CrmTemplateModel,
        UserToken: UserTokenModel

      },
      sequelizeTransaction
    } = this.context
    const { userName, email, password } = this.args
    try {
      const whereCondition = {
        [Op.or]: [{ email: email?.toLowerCase?.() },
          { userName: userName?.toLowerCase() }]
      }

      const hostExist = await HostModel.findOne({
        where: whereCondition,
        paranoid: false,
        transaction: sequelizeTransaction
      })
      if (hostExist) return this.addError('UserAlreadyExistsErrorType')

      const encryptedPassword = await bcrypt.hash(password, 15)

      const newHostDetails = await HostModel.create({
        ...this.args,
        userName: userName?.toLowerCase(),
        email: email?.toLowerCase(),
        encryptedPassword
      },
      { attributes: { exclude: ['encryptedPassword'] } },
      { transaction: sequelizeTransaction })

      const token = uuid()
      await UserTokenModel.create({
        userId: newHostDetails.id,
        token,
        tokenType: 'email',
        actioneeType: USER_TYPES.HOST
      },
      { transaction: sequelizeTransaction })

      const currencies = await CurrencyModel.findAll({ transaction: sequelizeTransaction })

      const walletDetails = currencies.flatMap((currency) => {
        if (!currency.isFiat) {
          return currency.network.map((network) => {
            return {
              amount: '0',
              currencyId: currency.id,
              primary: !!currency.primary,
              network: network,
              ownerId: newHostDetails.id
            }
          })
        } else {
          return {
            amount: '0',
            currencyId: currency.id,
            primary: !!currency.primary,
            ownerId: newHostDetails.id

          }
        }
      })
      await HostWalletModel.bulkCreate(walletDetails, { transaction: sequelizeTransaction })
      // Welcome aboard email
      const crmTemplate = await CrmTemplateModel.findOne({
        where: { category: EMAIL_TEMPLATE_CATEGORY.WELCOME_AND_VERIFY_EMAIL },
        transaction: sequelizeTransaction
      })
      if (!crmTemplate) {
        this.addError('SomethingWentWrongErrorType', 'Email template not found.')
        return
      }
      const { id } = newHostDetails
      const verifyEmailUrl = `${config.get('hostFrontendAppUrl')}/verify/${id}/${token}`
      const emailData = {
        email,
        verifyEmailUrl,
        appName: config.get('app.appName'),
        name: userName || 'User'
      }
      await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
        email,
        crmId: crmTemplate.id,
        emailDynamicData: emailData
      })
      return { message: 'Host Registered' }
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
