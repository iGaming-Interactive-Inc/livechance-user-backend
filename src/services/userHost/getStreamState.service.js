import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

export default class GetStreamStateService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel, LiveStreamMetadata: LiveStreamModel, Rating: RatingModel }
    } = this.context

    const { meetingId } = this.args

    const liveStream = await LiveStreamModel.findOne({
      where: { meetingId, isLiveStreamActive: true },
      attributes: [
        'id', 'meetingId', 'name', 'description', 'hostName',
        'streamImageUrl', 'ratingId', 'likeCount', 'activeGameId',
        'activeCasinoGameCode', 'activeCasinoProvider',
        'costToEnter', 'startTime', 'moreDetails'
      ],
      useMaster: true,
      include: [
        {
          model: UserModel,
          as: 'user',
          attributes: ['id', 'userName', 'profileImageUrl', 'isLiveStreamingActive'],
          required: true
        },
        {
          model: RatingModel,
          as: 'rating',
          attributes: ['id', 'ratings'],
          required: false
        }
      ]
    })

    if (!liveStream) return { user: null, stream: null }

    return {
      user: {
        id: liveStream.user.id,
        userName: liveStream.user.userName,
        profileImageUrl: liveStream.user.profileImageUrl,
        isLive: liveStream.user.isLiveStreamingActive
      },
      stream: {
        id: liveStream.id,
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
    }
  }
}
