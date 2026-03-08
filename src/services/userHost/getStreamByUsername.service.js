import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    username: { type: 'string' }
  },
  required: ['username']
}

const constraints = ajv.compile(schema)

export default class GetStreamByUsernameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel, LiveStreamMetadata: LiveStreamModel, Rating: RatingModel }
    } = this.context

    const { username } = this.args

    const user = await UserModel.findOne({
      where: { userName: username },
      attributes: ['id', 'userName', 'profileImageUrl', 'isLiveStreamingActive'],
      useMaster: true,
      include: [
        {
          model: LiveStreamModel,
          as: 'liveStreams',
          where: { isLiveStreamActive: true },
          required: false,
          attributes: [
            'id', 'userId', 'meetingId', 'name', 'description', 'hostName',
            'streamImageUrl', 'ratingId', 'likeCount', 'activeGameId',
            'activeCasinoGameCode', 'activeCasinoProvider',
            'costToEnter', 'startTime', 'moreDetails'
          ],
          include: [
            {
              model: RatingModel,
              as: 'rating',
              attributes: ['id', 'ratings'],
              required: false
            }
          ]
        }
      ]
    })

    if (!user) return this.addError('UserNotFoundErrorType')

    const liveStream = user.liveStreams?.[0] || null

    return {
      user: {
        id: user.id,
        userName: user.userName,
        profileImageUrl: user.profileImageUrl,
        isLive: user.isLiveStreamingActive && !!liveStream
      },
      stream: liveStream
        ? {
            id: liveStream.id,
            userId: liveStream.userId,
            meetingId: liveStream.meetingId,
            name: liveStream.name,
            description: liveStream.description,
            hostName: liveStream.hostName,
            streamImageUrl: liveStream.streamImageUrl,
            rating: liveStream.rating,
            likeCount: liveStream.likeCount,
            activeGameId: liveStream.activeGameId,
            activeCasinoGameCode: liveStream.activeCasinoGameCode || null,
            activeCasinoProvider: liveStream.activeCasinoProvider || null,
            costToEnter: liveStream.costToEnter,
            startTime: liveStream.startTime,
            isCreatorMode: liveStream.moreDetails?.isCreatorMode || false
          }
        : null
    }
  }
}
