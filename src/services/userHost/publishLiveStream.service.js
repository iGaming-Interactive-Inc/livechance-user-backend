import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import RestartAtomicRouletteService from '../game/atomicRoulette/restartAtomicRoulette.service'
import EndLiveStreamService from './endLiveStream.service'

const schemas = {
  type: 'object',
  properties: {
    userId: { type: 'number' },
    name: { type: 'string' },
    description: { type: 'string' },
    hostName: { type: 'string' },
    password: { type: 'string' },
    meetingId: { type: 'string' },
    ratingId: { type: 'string' },
    entryFees: { type: 'string' },
    isCreatorMode: { type: 'boolean' }
  },
  required: ['userId', 'meetingId']
}

const constraints = ajv.compile(schemas)

export default class PublishUserHostLiveStreamService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: { LiveStreamMetadata: LiveStreamModel, User: UserModel, Rating: RatingModel },
        auth: { id: userId },
        sequelizeTransaction
      } = this.context

      const userDetails = await UserModel.findOne({
        where: { id: userId },
        attributes: ['id', 'userName', 'email', 'active', 'isLiveStreamingActive']
      })
      if (!userDetails) return this.addError('InvalidHostErrorType')
      if (!userDetails.active) return this.addError('HostIsNotActiveErrorType')

      console.log('User details:', userDetails)
      const liveStreamExist = await LiveStreamModel.findOne({
        attributes: ['userId', 'isLiveStreamActive'],
        where: { userId, isLiveStreamActive: true }
      })
      if (liveStreamExist) {
        await EndLiveStreamService.run({}, { ...this.context, auth: { id: userId } })
      }
      console.log('Live stream does not exist, proceeding to create a new one')
      const rating = await RatingModel.findOne({
        where: { ratings: this.args.ratingId }
      })
      if (!rating) {
        return this.addError('InvalidRatingErrorType')
      }
      console.log('Rating found:', rating)
      await LiveStreamModel.create(
        { ...this.args, isLiveStreamActive: true, ratingId: rating.id,
          startTime: new Date(), costToEnter: this.args.entryFees,
          moreDetails: { isCreatorMode: this.args?.isCreatorMode || false }
        },
        { transaction: sequelizeTransaction }
      )

      await userDetails.reload({ transaction: sequelizeTransaction })
      await userDetails.set({
        isLiveStreamingActive: true,
        betCount: 0
      })

      await userDetails.save({ transaction: sequelizeTransaction })

      const restartRound = await RestartAtomicRouletteService.run(
        {
          userId,
          isLiveStreamingActive: userDetails.isLiveStreamingActive,
          meetingId: this.args.meetingId,
          isCreatorMode: this.args?.isCreatorMode || false
        },
        this.context
      )
      console.log('Restart round result:', restartRound)
      if (!restartRound) {
        return this.addError('SomethingWentWrongErrorType', 'Unable to start game round')
      }

      return { message: 'Live stream is created' }
    } catch (error) {
      console.error('Error in PublishUserHostLiveStreamService:', error)
      return this.addError('InternalServerError', error.message || 'Unexpected error occurred')
    }
  }
}
