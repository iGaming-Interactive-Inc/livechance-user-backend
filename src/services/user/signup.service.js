import axios from 'axios'
import bcrypt from 'bcrypt'
import { Op } from 'sequelize'
import { v4 as uuid } from 'uuid'
import config from '../../configs/app.config'
import ajv from '../../libs/ajv'
import { AFFILIATE_STATUS, EMAIL_TEMPLATE_CATEGORY, SALT_ROUNDS, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    email: { type: 'string' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    phone: { type: 'string' },
    password: {
      type: 'string',
      pattern: '(?=.*[A-Z])',
      minLength: 5
    },
    userName: { type: 'string' },
    active: { type: 'boolean' },
    emailVerified: { type: 'boolean' },
    userType: { type: 'string' },
    country: { type: 'string' },
    referrerCode: { type: 'string' }, // ✅ Referral Code
    affiliatedBy: { type: 'string' }, // ✅ Affiliate Code
    // ✅ Leveling and RakeBack Defaults — FIXED
    level: { type: 'number', default: 1 },
    currentXp: { type: 'number', default: 0 },
    nextLevelXp: { type: 'number', default: 1000 },
    lifetimeXp: { type: 'number', default: 0 },
    rakeBackPercentage: { type: 'number', default: 0 },
    totalRakeBackEarned: { type: 'number', default: 0 }
  },
  required: ['email', 'password', 'userName'],
  additionalProperties: false
}

const constraints = ajv.compile(schema)

export default class SignupService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        User: UserModel,
        UserToken: UserTokenModel,
        Affiliate: AffiliateModel,
        Currency,
        Wallet: WalletModel,
        CrmTemplate: CrmTemplateModel
      },
      sequelizeTransaction
    } = this.context

    const userObj = {
      firstName: this.args.firstName,
      lastName: this.args.lastName,
      email: this.args.email.toLowerCase(),
      userName: this.args.userName.toLowerCase(),
      referrerCode: this.args.referrerCode,
      affiliatedBy: this.args.affiliatedBy,
      dateOfBirth: this.args.dateOfBirth,
      emailVerified: false // user created as unverified
    }

    const existingUser = await UserModel.findOne({
      where: {
        [Op.or]: [
          { email: userObj.email },
          { userName: userObj.userName }
        ]
      },
      paranoid: false,
      transaction: sequelizeTransaction
    })

    if (existingUser) {
      return this.addError('UserAlreadyExistsErrorType', `Email or UserName is already registered`)
    }

    // Hash password
    userObj.encryptedPassword = await bcrypt.hash(this.args.password, SALT_ROUNDS)

    // Create email verification token
    const token = uuid()
    userObj.UserTokens = [{
      token,
      tokenType: 'email',
      actioneeType: USER_TYPES.USER
    }]

    // Prepare wallets for all currencies
    const currencies = await Currency.findAll({ transaction: sequelizeTransaction, raw: true })
    const wallets = []
    currencies.forEach(currency => {
      if (!currency.isFiat && currency.network?.length) {
        currency.network.forEach(network => {
          wallets.push({
            amount: '0',
            currencyId: currency.id,
            primary: !!currency.primary,
            network
          })
        })
      } else {
        wallets.push({
          amount: '0',
          currencyId: currency.id,
          primary: !!currency.primary
        })
      }
    })
    userObj.wallets = wallets

    try {
      // Check referral
      if (userObj.referrerCode) {
        const referrerUser = await UserModel.findOne({
          where: { userName: userObj.referrerCode },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        if (!referrerUser) {
          return this.addError('InvalidReferralCodeErrorType', `User with referralCode ${userObj.referrerCode} not found`)
        }
      }

      // Check affiliate
      if (userObj.affiliatedBy) {
        const affiliate = await AffiliateModel.findOne({
          where: { code: userObj.affiliatedBy, status: AFFILIATE_STATUS.ACTIVE },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        if (!affiliate) {
          return this.addError('InvalidAffiliateCodeErrorType', `Affiliate code ${userObj.affiliatedBy} not found`)
        }
      }

      // Create user with wallets and token
      const newUser = await UserModel.create(userObj, {
        include: [
          { model: WalletModel, as: 'wallets' },
          { model: UserTokenModel, as: 'UserTokens' }
        ],
        transaction: sequelizeTransaction,
        attributes: { exclude: ['encryptedPassword'] }
      })

      // Send welcome / verification email
      const crmTemplate = await CrmTemplateModel.findOne({
        where: { category: EMAIL_TEMPLATE_CATEGORY.WELCOME_AND_VERIFY_EMAIL },
        transaction: sequelizeTransaction
      })

      if (!crmTemplate) {
        return this.addError('SomethingWentWrongErrorType', 'Email template not found.')
      }

      const verifyEmailUrl = `${config.get('userFrontendAppUrl')}/verify/${newUser.id}/${token}/${newUser.userName}`
      const emailData = {
        email: newUser.email,
        verifyEmailUrl,
        appName: config.get('app.appName'),
        name: newUser.userName || 'User'
      }

      await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
        email: newUser.email,
        crmId: crmTemplate.id,
        emailDynamicData: emailData
      })

      // Bonus can be given after email verification if you want
      // await DistributeRegistrationBonusService.execute({ userId: newUser.id }, this.context)

      return {
        message: 'User Registered, please verify your email',
        newUser: newUser.toJSON()
      }
    } catch (e) {
      console.error('Signup error:', e)
      return this.addError('SomethingWentWrongErrorType', 'Signup process failed')
    }
  }
}
