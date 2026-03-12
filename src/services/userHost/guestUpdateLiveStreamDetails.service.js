import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    numberOfUsersJoined: { type: ['number', 'string'] }
  },
  required: ['meetingId', 'numberOfUsersJoined']
}

const constraints = ajv.compile(schema)

export default class GuestUpdateLiveStreamDetailsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel },
      sequelizeTransaction
    } = this.context

    const { meetingId, numberOfUsersJoined } = this.args

    const meetingExist = await LiveStreamModel.findOne({
      where: { meetingId }
    })

    if (!meetingExist) {
      return this.addError('LiveStreamNotFoundErrorType', 'Live stream meeting not found')
    }

    await LiveStreamModel.update(
      {
        moreDetails: {
          ...meetingExist.moreDetails,
          numberOfUsersJoined: Number(numberOfUsersJoined)
        }
      },
      {
        where: { meetingId },
        transaction: sequelizeTransaction
      }
    )

    return {
      message: 'Meeting details updated successfully',
      numberOfUsersJoined: Number(numberOfUsersJoined)
    }
  }
}
