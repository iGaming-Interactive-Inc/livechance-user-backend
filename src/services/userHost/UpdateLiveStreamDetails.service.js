import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import AWS from 'aws-sdk'
import { s3FileUpload } from '../../utils/s3ImageUpload'
import { v4 as uuid } from 'uuid'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    numberOfUsersJoined: { type: ['number', 'string'] }
  },
  required: ['meetingId', 'numberOfUsersJoined']
}
const constraints = ajv.compile(schema)

/**
 * Provides service for the updating user profile photo functionality
 * @export
 * @class UpdateLiveStreamDetailsService
 * @extends {ServiceBase}
 */
export default class UpdateLiveStreamDetailsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { meetingId, numberOfUsersJoined } = this.args

    const meetingExist = await LiveStreamModel.findOne({
      where: {
        meetingId: meetingId,
        userId: userId
      }
    })

    if (!meetingExist) {
      return this.addError('LiveStreamNotFoundErrorType', 'Live stream meeting not found')
    }

    const updated = await LiveStreamModel.update(
      {
        moreDetails: {
          ...meetingExist.moreDetails,
          numberOfUsersJoined: Number(numberOfUsersJoined)
        }
      },
      {
        where: {
          userId: userId,
          meetingId: meetingId,
        },
        transaction: sequelizeTransaction
      }
    )

    return {
      message: 'Meeting details updated successfully',
      numberOfUsersJoined: Number(numberOfUsersJoined)
    }
  }
}
