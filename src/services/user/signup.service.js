import axios from 'axios'
import bcrypt from 'bcrypt'
import { Op } from 'sequelize'
import { v4 as uuid } from 'uuid'
import ajv from '../../libs/ajv'
import { AFFILIATE_STATUS, SALT_ROUNDS, USER_TYPES, EMAIL_TEMPLATE_CATEGORY } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import DistributeRegistrationBonusService from '../bonus/distributeRegistrationBonus.service'
import config from '../../configs/app.config'

// import geoip from 'geoip-lite'
// import jwt from 'jsonwebtoken'

const schema = {
  type: 'object',
  properties: {
    // userUniqueId: { type: 'string' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    email: { type: 'string' },
    password: {
      type: 'string',
      pattern: '(?=.*[A-Z])',
      minLength: 5
    },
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

/**
 * Provides service to signup the user
 * @export
 * @class SignupService
 * @extends {ServiceBase}
 */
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
        Currency: CurrencyModel,
        Wallet: WalletModel,
        CrmTemplate: CrmTemplateModel
      },
      sequelizeTransaction
    } = this.context

    // const ip = this.context.req.ip
    // const cleanedAddress = ip.split(':').pop()
    // const geo = geoip.lookup(cleanedAddress)
    // const rawHeaders = this.context.req.rawHeaders
    // const xForwardedFor = rawHeaders[rawHeaders.indexOf('X-Forwarded-For') + 1]

    // const geo = geoip.lookup(xForwardedFor)

    const userObj = {
      firstName: this.args.firstName,
      lastName: this.args.lastName,
      email: this.args?.email?.toLowerCase?.(),
      userName: this.args?.userName?.toLowerCase?.(),
      referrerCode: this.args.referrerCode,
      affiliatedBy: this.args.affiliatedBy,
      dateOfBirth: this.args.dateOfBirth,
      emailVerified: true
      // country: geo.country,
      // countryCode: geo.countryCode
    }

    const whereCondition = {
      [Op.or]: [
        {
          userName: userObj.userName
        },
        {
          email: userObj.email
        }
      ]
    }

    const user = await UserModel.findOne({
      where: whereCondition,
      paranoid: false,
      transaction: sequelizeTransaction
    })

    if (user) {
      return this.addError(
        'UserAlreadyExistsErrorType',
        `email: ${userObj.email} or or username: ${userObj.userName}already registered`
      )
    }

    // Getting our Password hashed before saving
    userObj.encryptedPassword = await bcrypt.hash(this.args.password, SALT_ROUNDS)

    try {
      // Referral code check
      if (userObj.referrerCode) {
        const referrerUser = await UserModel.findOne({
          where: { referralCode: userObj.referrerCode },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        if (!referrerUser) {
          return this.addError(
            'InvalidReferralCodeErrorType',
            `User with referralCode: ${userObj.referrerCode} not found`
          )
        }
      }

      // Affiliate code check
      if (userObj.affiliatedBy) {
        const affiliate = await AffiliateModel.findOne({
          where: { code: userObj.affiliatedBy, status: AFFILIATE_STATUS.ACTIVE },
          paranoid: false,
          transaction: sequelizeTransaction
        })
        if (!affiliate) {
          return this.addError(
            'InvalidAffiliateCodeErrorType',
            `Affiliate code: ${userObj.affiliatedBy} not found`
          )
        }
      }

      // Create user first
      const newUser = await UserModel.create(userObj, {
        attributes: { exclude: ['encryptedPassword'] },
        transaction: sequelizeTransaction
      })

      // Create wallets AFTER user creation (same as CreateUserService)
      const currencies = await CurrencyModel.findAll({ transaction: sequelizeTransaction })
      console.log('✌️currencies --->', currencies)
      console.log('✌️newUser --->', newUser)

      const walletPromises = currencies.flatMap((currency) => {
        console.log('✌️currency --->', currency.dataValues)
        return WalletModel.create({
          ownerId: newUser.id,
          ownerType: USER_TYPES.USER,
          amount: '0',
          currencyId: currency.dataValues?.id,
          primary: currency.dataValues?.primary
        }, { transaction: sequelizeTransaction })
      })

      await Promise.all(walletPromises)

      // Create verification token
      const token = uuid()
      await UserTokenModel.create({
        userId: newUser.id,
        token: token,
        tokenType: 'email',
        actioneeType: USER_TYPES.USER
      }, { transaction: sequelizeTransaction })

      const { id, email, userName } = newUser
      // Welcome aboard email
      const crmTemplate = await CrmTemplateModel.findOne({
        where: { category: EMAIL_TEMPLATE_CATEGORY.WELCOME_AND_VERIFY_EMAIL },
        transaction: sequelizeTransaction
      })

      if (!crmTemplate) {
        this.addError('SomethingWentWrongErrorType', 'Email template not found.')
        return
      }
      // const jwtToken = await jwt.sign(
      //   { id: newUser.id, email: newUser.email },
      //   config.get('jwt.loginTokenSecret'),
      //   { expiresIn: config.get('jwt.loginTokenExpiry') }
      // )
      const verifyEmailUrl = `${config.get('userFrontendAppUrl')}/verify/${id}/${token}`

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

      const createdWallets = await Promise.all(walletPromises)
      const primaryWallet = createdWallets.find(w => w.primary)

      await DistributeRegistrationBonusService.execute({ userId: newUser.id, userWalletId: primaryWallet.dataValues.id }, this.context)

      return { message: 'User Registered', newUser: newUser.toJSON() }
    } catch (e) {
      console.log('Signup error:', e)
      return this.addError('SomethingWentWrongErrorType', 'Signup process failed')
    }
  }
}
// console.log('✌️Currency --->', Currency);
// const currencies = await CurrencyModel.findAll({
//   transaction: sequelizeTransaction
// })

// const wallets = currencies.flatMap((currency) => {
//   if (!currency.isFiat) {
//     return currency.network.map((network) => {
//       return {
//         amount: '0',
//         currencyId: currency.id,
//         primary: !!currency.primary,
//         network: network
//       }
//     })
//   } else {
//     return {
//       amount: '0',
//       currencyId: currency.id,
//       primary: !!currency.primary
//     }
//   }
// })
// console.log('✌️wallets --->', wallets);

// userObj.wallets = wallets

// const currencies = await CurrencyModel.findAll({ transaction: sequelizeTransaction })

//     const promises = currencies.map((currency) => {
//       return WalletModel.create({
//         ownerId: newUser.dataValues.id,
//         ownerType: USER_TYPES.USER,
//         amount: '0',
//         currencyId: currency.id,
//         primary: currency.primary
//       }, { transaction: sequelizeTransaction })
//     })

//     await Promise.all(promises)

// const token = uuid()
// userObj.UserTokens = [
//   {
//     token: token,
//     tokenType: 'email',
//     actioneeType: USER_TYPES.USER
//   }
// ]

// try {
//   if (userObj.referrerCode) {
//     const referrerUser = await UserModel.findOne({
//       where: { referralCode: userObj.referrerCode },
//       paranoid: false,
//       transaction: sequelizeTransaction
//     })

//     if (!referrerUser) {
//       return this.addError(
//         'InvalidReferralCodeErrorType',
//         `User of this referralCode: ${userObj.referrerCode} not found`
//       )
//     }
//   }

// if (userObj.affiliatedBy) {
//   const affiliate = await AffiliateModel.findOne({
//     where: {
//       code: userObj.affiliatedBy,
//       status: AFFILIATE_STATUS.ACTIVE
//     },
//     paranoid: false,
//     transaction: sequelizeTransaction
//   })

//   if (!affiliate) {
//     return this.addError(
//       'InvalidAffiliateCodeErrorType',
//       `affiliateCode: ${userObj.affiliatedBy} not found`
//     )
//   }
// }

// await UserModel.create(userObj, {
//   attributes: { exclude: ['encryptedPassword'] },
//   include: [
//     {
//       model: WalletModel,
//       as: 'wallets'
//     },
//     {
//       model: UserTokenModel
//     }
//   ],
//   transaction: sequelizeTransaction
// })

// const { id, email, userName } = newUser

// // Welcome aboard email
// const crmTemplate = await CrmTemplateModel.findOne({
//   where: { category: EMAIL_TEMPLATE_CATEGORY.WELCOME_AND_VERIFY_EMAIL },
//   transaction: sequelizeTransaction
// })

// if (!crmTemplate) {
//   this.addError('SomethingWentWrongErrorType', 'Email template not found.')
//   return
// }
// // const jwtToken = await jwt.sign(
// //   { id: newUser.id, email: newUser.email },
// //   config.get('jwt.loginTokenSecret'),
// //   { expiresIn: config.get('jwt.loginTokenExpiry') }
// // )
// const verifyEmailUrl = `${config.get('userFrontendAppUrl')}/verify/${id}/${token}`
// const emailData = {
//   email,
//   verifyEmailUrl,
//   appName: config.get('app.appName'),
//   name: userName || 'User'
// }

// await axios.post(`${config.get('game_engine_url')}/api/v1/mail/send-mail`, {
//   email,
//   crmId: crmTemplate.id,
//   emailDynamicData: emailData
// })

// const primaryWallet = newUser.wallets.find(wallets => wallets.primary)
// await DistributeRegistrationBonusService.execute({ userId: newUser.id, userWalletId: primaryWallet.dataValues.id }, this.context)
//       return {
//         message: 'User Registered'
//       }
//     } catch (e) {
//       console.log('e>>>>>>>>>>>>>>>...', e)
//       return this.addError('SomethingWentWrongErrorType', 'Token is not valid')
//     }
//   }
// }
