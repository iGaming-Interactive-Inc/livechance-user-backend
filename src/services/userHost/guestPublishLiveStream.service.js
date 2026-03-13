import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { setData } from '../../helpers/redis.helpers'

const HEARTBEAT_TTL = 300 // 5 minutes in seconds

const schema = {
  type: 'object',
  properties: {
    guestId: { type: 'string' },
    guestUsername: { type: 'string' },
    meetingId: { type: 'string' },
    name: { type: 'string', maxLength: 20 }
  },
  required: ['guestId', 'meetingId', 'name']
}

const constraints = ajv.compile(schema)

export default class GuestPublishLiveStreamService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: { LiveStreamMetadata: LiveStreamModel, Rating: RatingModel },
        sequelizeTransaction
      } = this.context

      const { guestId, guestUsername, meetingId, name } = this.args

      // End any existing active guest stream with same guestId
      const existingStream = await LiveStreamModel.findOne({
        where: { meetingId, isLiveStreamActive: true },
        transaction: sequelizeTransaction
      })
      if (existingStream) {
        await existingStream.update(
          { isLiveStreamActive: false, endTime: new Date(), activeGameId: null },
          { transaction: sequelizeTransaction }
        )
      }

      // Default to 'G' rating
      const rating = await RatingModel.findOne({
        where: { ratings: 'G' }
      })
      if (!rating) {
        return this.addError('InvalidRatingErrorType')
      }

      await LiveStreamModel.create(
        {
          userId: null,
          meetingId,
          name,
          isLiveStreamActive: true,
          ratingId: rating.id,
          startTime: new Date(),
          costToEnter: '0',
          moreDetails: {
            guestId,
            guestUsername: guestUsername || guestId,
            isGuestStream: true,
            isCreatorMode: false
          }
        },
        { transaction: sequelizeTransaction }
      )

      await setData(`guest-stream:alive:${meetingId}`, '1', HEARTBEAT_TTL)

      return { message: 'Guest live stream is created', meetingId }
    } catch (error) {
      console.error('Error in GuestPublishLiveStreamService:', error)
      return this.addError('InternalServerError', error.message || 'Unexpected error occurred')
    }
  }
}
