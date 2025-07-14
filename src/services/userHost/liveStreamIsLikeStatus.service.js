import ServiceBase from '../../libs/serviceBase'

/**
 * This service checks if a user has liked or disliked a particular live stream.
 * @export
 * @class GetLiveStreamIsLikeStatusService
 * @extends {ServiceBase}
 */
export default class GetLiveStreamIsLikeStatusService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        LiveStreamMetadata,
        LiveStreamFeedback
      },
      sequelizeTransaction
    } = this.context

    const { meetingId, userId } = this.args
    // Get stream ID from metadata
    const liveStream = await LiveStreamMetadata.findOne({
      where: { meetingId },
      attributes: ['id'],
      transaction: sequelizeTransaction
    })
    if (!liveStream) {
      return this.addError('LiveStreamNotFoundErrorType')
    }
    const feedback = await LiveStreamFeedback.findOne({
      where: {
        userId,
        liveStreamId: liveStream.id
      },
      attributes: ['is_like', 'report'],
      transaction: sequelizeTransaction
    })

    return {
      message: 'Reaction fetched successfully',
      data: feedback
        ? {
            isLike: feedback.dataValues.is_like, // true = like, false = dislike, null = none
            report: feedback.report
          }
        : {
            isLike: null,
            report: false
          }
    }
  }
}
