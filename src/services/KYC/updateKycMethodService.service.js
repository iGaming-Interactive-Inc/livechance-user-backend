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
        Wallet: WalletModel
      },
      sequelizeTransaction
    } = this.context

    const { payload, rawBody, headers } = this.args

    // Verify webhook signature first
    const webhookSecret = config.get('kyc_verification.sumsub_webhook_secret')
    const receivedDigest = headers?.['x-payload-digest']
    const digestAlgorithm = headers?.['x-payload-digest-alg'] || 'HMAC_SHA256_HEX'
    const isProduction = process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging'

    // In production, webhook secret is mandatory
    if (isProduction && !webhookSecret) {
      console.error('Webhook secret is not configured in production environment')
      return this.addError('InternalServerErrorType', 'Webhook verification not configured')
    }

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
        return this.addError('UnauthorizedType', 'Invalid webhook signature')
      }
      console.log('Webhook signature verified successfully')
    } else {
      console.warn('Sumsub webhook secret is not configured. Skipping signature verification in development.')
    }

    try {
      // Validate required fields
      if (!payload.externalUserId) {
        console.error('Missing externalUserId in webhook payload', payload)
        return this.addError('BadRequestType', 'Missing externalUserId in webhook payload')
      }

      // Extract userId from externalUserId with improved validation
      // Expected formats: "basic-123", "advanced-456", or just "789"
      let userId
      const externalUserIdParts = payload.externalUserId.split('-')

      if (externalUserIdParts.length === 2) {
        // Format: "basic-123" or "advanced-456"
        userId = externalUserIdParts[1]
      } else if (externalUserIdParts.length === 1) {
        // Format: "123" (direct user ID)
        userId = externalUserIdParts[0]
      } else {
        // Invalid format
        console.error('Invalid externalUserId format', payload.externalUserId)
        return this.addError('BadRequestType', `Invalid externalUserId format: ${payload.externalUserId}`)
      }

      // Validate userId is numeric
      if (!userId || isNaN(userId)) {
        console.error('Invalid userId extracted from externalUserId', { externalUserId: payload.externalUserId, userId })
        return this.addError('BadRequestType', 'Invalid userId in externalUserId')
      }

      // Extract webhook data
      const payloadType = payload.type || ''
      const reviewStatus = payload.reviewStatus || ''
      const reviewAnswer = payload.reviewResult?.reviewAnswer || ''
      const reviewRejectType = payload.reviewResult?.reviewRejectType || ''
      const levelName = payload.levelName || ''

      // Fetch user and wallet details
      const userDetails = await UserModel.findOne({
        where: { id: userId },
        include: [{
          model: WalletModel,
          where: { primary: true },
          as: 'wallets'
        }],
        transaction: sequelizeTransaction
      })

      if (!userDetails) {
        return this.addError('NotFoundType', `User not found with ID: ${userId}`)
      }

      const userWallet = userDetails.wallets?.length ? userDetails.wallets[0] : null

      // Initialize KYC status object
      const kycStatusJson = userDetails.sumsubKycStatus || {}
      let shouldUpdateDb = false
      let shouldEmitWallet = false
      let walletEmitData = {}

      // Determine KYC level field
      const kycLevelField = this._getKycLevelField(levelName)

      // Handle different webhook types and update KYC status
      switch (payloadType) {
        case 'applicantCreated':
          // Initial creation - store applicantId and set init status
          kycStatusJson[kycLevelField] = reviewStatus
          shouldUpdateDb = true
          await UserModel.update({
            applicantId: payload.applicantId,
            sumsubKycStatus: kycStatusJson
          }, {
            where: { id: userId },
            transaction: sequelizeTransaction
          })
          break

        case 'applicantPending':
        case 'applicantPrechecked':
          // Documents uploaded, waiting for review
          kycStatusJson[kycLevelField] = reviewStatus
          shouldUpdateDb = true
          shouldEmitWallet = true
          walletEmitData = { closeKycPopup: false, sumsubKycStatus: kycStatusJson }
          break

        case 'applicantReviewed':
        case 'applicantActionReviewed':
        case 'applicantWorkflowCompleted':
          // Final review completed
          if (reviewAnswer === 'GREEN') {
            console.log('user passed kyc verification ====', { userId, payload })
            // Additional age verification check
            const dobString = payload.applicantData?.dob
            if (dobString && !this._verifyMinimumAge(dobString, 21)) {
              console.error(`User ${userId} failed age verification. Age is below 21.`)
              kycStatusJson[kycLevelField] = 'rejected'
              shouldUpdateDb = true
              shouldEmitWallet = true
              walletEmitData = {
                closeKycPopup: true,
                sumsubKycStatus: kycStatusJson,
                kycRejectionMessage: 'KYC verification failed. You must be at least 21 years old to use our services.'
              }
            } else {
              kycStatusJson[kycLevelField] = 'completed'
              shouldUpdateDb = true
              shouldEmitWallet = true
              walletEmitData = {
                closeKycPopup: true,
                sumsubKycStatus: kycStatusJson,
                kycApprovalMessage: 'KYC verification successful!'
              }
            }
          } else if (reviewAnswer === 'RED') {
            // Check if FINAL rejection or RETRY
            if (reviewRejectType === 'FINAL') {
              kycStatusJson[kycLevelField] = 'rejected'
            } else {
              kycStatusJson[kycLevelField] = 'retry'
            }
            shouldUpdateDb = true
            shouldEmitWallet = true
            walletEmitData = {
              closeKycPopup: true,
              sumsubKycStatus: kycStatusJson,
              kycRejectionMessage: reviewRejectType === 'FINAL'
                ? 'KYC verification failed. Please contact support.'
                : 'KYC verification failed. Please try again with correct documents.'
            }
          } else if (reviewAnswer === 'YELLOW') {
            // Pending additional review
            kycStatusJson[kycLevelField] = 'pending'
            shouldUpdateDb = true
            shouldEmitWallet = true
            walletEmitData = { closeKycPopup: false, sumsubKycStatus: kycStatusJson }
          }
          break

        case 'applicantOnHold':
        case 'applicantActionOnHold':
          // Verification paused
          kycStatusJson[kycLevelField] = 'onHold'
          shouldUpdateDb = true
          shouldEmitWallet = true
          walletEmitData = {
            closeKycPopup: false,
            sumsubKycStatus: kycStatusJson,
            kycMessage: 'Your verification is on hold. We will notify you once it resumes.'
          }
          break

        case 'applicantReset':
          // Applicant reset - clear status back to init
          kycStatusJson[kycLevelField] = 'init'
          shouldUpdateDb = true
          shouldEmitWallet = true
          walletEmitData = { closeKycPopup: false, sumsubKycStatus: kycStatusJson }
          break

        case 'applicantDeleted':
          // Applicant deleted - remove KYC status
          delete kycStatusJson[kycLevelField]
          shouldUpdateDb = true
          break

        case 'applicantPersonalInfoChanged':
        case 'applicantTagsChanged':
          // Info changed - may need re-review
          if (reviewStatus === 'pending') {
            kycStatusJson[kycLevelField] = reviewStatus
            shouldUpdateDb = true
            shouldEmitWallet = true
            walletEmitData = { closeKycPopup: false, sumsubKycStatus: kycStatusJson }
          }
          break

        case 'applicantLevelChanged':
          // Level changed - update status
          kycStatusJson[kycLevelField] = reviewStatus
          shouldUpdateDb = true
          break

        case 'videoIdentStatusChanged':
          // Video ident status changed
          kycStatusJson[kycLevelField] = reviewStatus
          kycStatusJson.videoIdentStatus = payload.videoIdentReviewStatus
          shouldUpdateDb = true
          break

        case 'applicantWorkflowFailed':
          // Workflow failed
          kycStatusJson[kycLevelField] = 'failed'
          shouldUpdateDb = true
          shouldEmitWallet = true
          walletEmitData = {
            closeKycPopup: true,
            sumsubKycStatus: kycStatusJson,
            kycRejectionMessage: 'Verification workflow failed. Please try again.'
          }
          break

        case 'applicantAwaitingService':
        case 'applicantAwaitingUser':
          // Awaiting action
          kycStatusJson[kycLevelField] = reviewStatus
          shouldUpdateDb = true
          shouldEmitWallet = true
          walletEmitData = {
            closeKycPopup: false,
            sumsubKycStatus: kycStatusJson,
            kycMessage: payloadType === 'applicantAwaitingUser'
              ? 'Additional information required. Please complete your verification.'
              : 'Your verification is being processed.'
          }
          break

        case 'applicantActionPending':
          // Applicant action pending
          kycStatusJson[kycLevelField] = 'actionPending'
          shouldUpdateDb = true
          break

        case 'videoIdentCompositionCompleted':
          // Video ident completed - usually comes with review result
          if (reviewAnswer) {
            kycStatusJson[kycLevelField] = reviewAnswer === 'GREEN' ? 'completed' : 'rejected'
            shouldUpdateDb = true
            shouldEmitWallet = true
            walletEmitData = {
              closeKycPopup: true,
              sumsubKycStatus: kycStatusJson
            }
          }
          break

        case 'applicantActivated':
        case 'applicantDeactivated':
          // Profile activation/deactivation
          kycStatusJson.accountActive = payloadType === 'applicantActivated'
          shouldUpdateDb = true
          break

        default:
          console.warn(`Unhandled webhook type: ${payloadType}`)
          break
      }

      // Update database if needed
      if (shouldUpdateDb) {
        await UserModel.update({
          sumsubKycStatus: kycStatusJson
        }, {
          where: { id: userId },
          transaction: sequelizeTransaction
        })

        // Refresh user data after update
        await userDetails.reload({ transaction: sequelizeTransaction })
      }

      // Emit wallet update if needed
      if (shouldEmitWallet && userWallet) {
        WalletEmitter.emitUserWalletBalance({
          ...userWallet.toJSON(),
          ...walletEmitData,
          sumsubKycStatus: userDetails.sumsubKycStatus
        }, userWallet.ownerId)
      }

      console.log(`Successfully processed webhook: ${payloadType} for user ${userId}`)
      return 'ok'
    } catch (error) {
      console.error('Error updating KYC status:', error)
      throw error
    }
  }

  /**
   * Helper method to determine KYC level field based on levelName
   * @param {string} levelName - The level name from webhook
   * @returns {string} - The field name in kycStatusJson
   */
  _getKycLevelField (levelName) {
    if (!levelName) return 'basicKyc'

    const lowerLevelName = levelName.toLowerCase()

    if (lowerLevelName.includes('basic')) {
      return 'basicKyc'
    } else if (lowerLevelName.includes('advanced')) {
      return 'advancedKyc'
    }

    // Default to basicKyc
    return 'basicKyc'
  }

  /**
   * Helper method to verify minimum age requirement
   * @param {string} dobString - Date of birth in format YYYY-MM-DD
   * @param {number} minimumAge - Minimum required age
   * @returns {boolean} - True if age meets requirement, false otherwise
   */
  _verifyMinimumAge (dobString, minimumAge) {
    try {
      const dob = new Date(dobString)
      const today = new Date()
      let age = today.getFullYear() - dob.getFullYear()
      const monthDiff = today.getMonth() - dob.getMonth()

      // Adjust age if birthday hasn't occurred this year
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--
      }

      return age >= minimumAge
    } catch (error) {
      console.error('Error calculating age:', error)
      return false
    }
  }
}
