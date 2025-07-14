import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    payload: { type: 'object' }
  }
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
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const { payload } = this.args
    try {
      if (payload.type === 'applicantCreated') {
        await UserModel.update({
          applicantId: payload.applicantId, sumsubKycStatus: payload.reviewStatus
        }, {
          where: {
            id: payload.externalUserId
          },
          transaction: sequelizeTransaction
        })
      }

      if (['applicantPending', 'applicantOnHold', 'videoIdentStatusChanged', 'applicantDeleted', 'applicantPrechecked', 'applicantActionOnHold'].includes(payload.type)) {
        await UserModel.update({
          sumsubKycStatus: payload.reviewStatus
        }, {
          where: {
            id: payload.externalUserId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantReviewed' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: payload.reviewStatus
        }, {
          where: {
            id: payload.externalUserId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantActionReviewed' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: payload.reviewStatus
        }, {
          where: {
            id: payload.externalUserId
          },
          transaction: sequelizeTransaction
        })
      }

      if (payload.type === 'applicantReset' && payload.reviewResult.reviewAnswer === 'GREEN') {
        await UserModel.update({
          sumsubKycStatus: payload.reviewStatus
        }, {
          where: {
            id: payload.externalUserId
          },
          transaction: sequelizeTransaction
        })
      }

      return 'ok'
    } catch (error) {
      // Log the error or handle it as needed
      console.error('Error updating KYC status:', error)
      throw error // Optionally rethrow the error to be handled by upstream logic
    }
  }
}
