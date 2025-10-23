import bcrypt from 'bcrypt'
// import { Op } from 'sequelize'
import { v4 as uuid } from 'uuid'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { SALT_ROUNDS, AFFILIATE_STATUS, USER_TYPES } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string', pattern: '(?=.*[A-Z])', minLength: 5 },
    userName: { type: 'string' },
    referrerCode: { type: 'string' },
    affiliatedBy: { type: 'string' },
    dateOfBirth: { type: 'string' },
    country: { type: 'string' },
    countryCode: { type: 'string' }
  },
  required: ['email', 'password', 'userName']
}

const constraints = ajv.compile(schema)

export default class SignupService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel, UserToken: UserTokenModel, Affiliate: AffiliateModel, Currency, Wallet: WalletModel },
      sequelizeTransaction
    } = this.context

    // Create user object
    const userObj = {
      firstName: this.args.firstName,
      lastName: this.args.lastName,
      email: this.args.email.toLowerCase(),
      userName: this.args.userName.toLowerCase(),
      referrerCode: this.args.referrerCode,
      affiliatedBy: this.args.affiliatedBy,
      dateOfBirth: this.args.dateOfBirth,
      emailVerified: true // For testing purposes
    }

    // Check if user exists
    const existingUser = await UserModel.findOne({
      where: { email: userObj.email },
      paranoid: false,
      transaction: sequelizeTransaction
    })

    if (existingUser) {
      return this.addError('UserAlreadyExistsErrorType', `Email ${userObj.email} is already registered`)
    }

    // Hash password
    userObj.encryptedPassword = await bcrypt.hash(this.args.password, SALT_ROUNDS)

    // Prepare wallets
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

    // Create email verification token
    const token = uuid()
    userObj.UserTokens = [
      {
        token,
        tokenType: 'email',
        actioneeType: USER_TYPES.USER
      }
    ]

    try {
      // Optional: check referral
      if (userObj.referrerCode) {
        await UserModel.findOne({
          where: { referralCode: userObj.referrerCode },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        // handle invalid referral if needed
      }

      // Optional: check affiliate
      if (userObj.affiliatedBy) {
        await AffiliateModel.findOne({
          where: { code: userObj.affiliatedBy, status: AFFILIATE_STATUS.ACTIVE },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        // handle invalid affiliate if needed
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

      return {
        message: 'User Registered',
        user: newUser.toJSON()
      }
    } catch (e) {
      console.error('Signup error:', e)
      return this.addError('SomethingWentWrongErrorType', 'Signup process failed')
    }
  }
}
