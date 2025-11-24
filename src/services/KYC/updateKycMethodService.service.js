import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import config from '../../configs/app.config'
import { verifyWebhookSignature } from '../../helpers/kycVerification.helpers'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

const schema = {
  type: 'object',
  properties: {
    payload: { type: 'object' },
    rawBody: { type: 'object' },
    headers: { type: 'object' }
  },
  required: ['payload']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to update all kyc webhook response
 * @export
 * @class UpdateKycMethodService
 * @extends {ServiceBase}
 */
export default class UpdateKycMethodService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
      },
      sequelizeTransaction
    } = this.context

    const { payload, rawBody, headers } = this.args
    let userId = null
    if (payload && payload.externalUserId) {
      userId = payload.externalUserId.split('-')[1]
    }

    // Verify webhook signature
    const webhookSecret = config.get('kyc_verification.sumsub_webhook_secret')
    const receivedDigest = headers?.['x-payload-digest']
    const digestAlgorithm = headers?.['x-payload-digest-alg'] || 'HMAC_SHA256_HEX'

    if (webhookSecret) {
      const isValid = verifyWebhookSignature(
        rawBody || Buffer.from(JSON.stringify(payload)),
        receivedDigest,
        digestAlgorithm,
        webhookSecret
      )

      if (!isValid) {
        console.error('Webhook signature verification failed', {
          type: payload?.type,
          applicantId: payload?.applicantId,
          externalUserId: payload?.externalUserId
        })
        this.addError('UnauthorizedType', 'Invalid webhook signature')
        return
      }

      console.log('Webhook signature verified successfully')
    } else {
      console.warn('Sumsub webhook secret is not configured. Skipping signature verification.')
    }

    try {
      // Validate required fields
      if (!payload.externalUserId) {
        console.error('Missing externalUserId in webhook payload', payload)
        this.addError('BadRequestType', 'Missing externalUserId in webhook payload')
        return 'error'
      }

      const userDetails = await UserModel.findOne({
        where: {
          id: userId
        },
        include: [{
          model: WalletModel,
          where: { primary: true },
          as: 'wallets',
        }],
        transaction: sequelizeTransaction
      })
      const userWallet = userDetails.wallets?.length ? userDetails.wallets[0] : null

      if (!userDetails) {
        console.error('User not found for externalUserId:', payload.externalUserId, userId)
        this.addError('NotFoundType', `User not found with ID: ${payload.externalUserId}, ${userId}`)
        return 'error'
      }

      let kycStatusJson = userDetails.sumsubKycStatus || {}

      // Update KYC status based on level
      if (payload.levelName === 'basic-kyc-level' && userDetails) {
        console.log('Basic KYC Level Webhook Received:', payload)
        kycStatusJson.basicKyc = payload.reviewStatus
      } else if (payload.levelName === 'advanced-kyc-level' && userDetails) {
        console.log('Advanced KYC Level Webhook Received:', payload)
        kycStatusJson.advancedKyc = payload.reviewStatus
      }

      if (payload.type === 'applicantCreated') {
        await UserModel.update({
          applicantId: payload.applicantId, sumsubKycStatus: kycStatusJson
        }, {
          where: {
            id: userId
          },
          transaction: sequelizeTransaction
        })
      }

      if (['applicantPending', 'applicantOnHold', 'videoIdentStatusChanged', 'applicantDeleted', 'applicantPrechecked', 'applicantActionOnHold'].includes(payload.type)) {
        await UserModel.update({
          sumsubKycStatus: kycStatusJson
        }, {
          where: {
            id: userId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantReviewed' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: kycStatusJson
        }, {
          where: {
            id: userId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantActionReviewed' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: kycStatusJson
        }, {
          where: {
            id: userId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantReset' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: kycStatusJson
        }, {
          where: {
            id: userId
          },
          transaction: sequelizeTransaction
        })
      }

      WalletEmitter.emitUserWalletBalance({
        ...userWallet?.toJSON(),
        closeKycPopup: true
      }, userWallet.ownerId)

      return 'ok'
    } catch (error) {
      // Log the error or handle it as needed
      console.error('Error updating KYC status:', error)
      throw error // Optionally rethrow the error to be handled by upstream logic
    }
  }
}
