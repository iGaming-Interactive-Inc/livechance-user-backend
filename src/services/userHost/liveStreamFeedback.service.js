import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    isLike: { type: ['boolean', 'null'] }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

export default class LiveStreamFeedbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        LiveStreamFeedback,
        LiveStreamMetadata
      },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context
    const { meetingId, isLike, report } = this.args

    if (isLike !== null && typeof isLike !== 'boolean') {
      return this.addError('InvalidReactionType')
    }

    const liveStream = await LiveStreamMetadata.findOne({
      where: { meetingId },
      transaction: sequelizeTransaction
    })
    console.log(liveStream, 'liveStream----------------->>')
    if (!liveStream) return this.addError('LiveStreamNotFoundErrorType')

    const existingFeedback = await LiveStreamFeedback.findOne({
      where: {
        userId,
        liveStreamId: liveStream.id
      },
      transaction: sequelizeTransaction
    })
    if (existingFeedback) {
      // If existing feedback is found ,then check for isLike with existingFeedback.isLike this,if both are same then no need to check anything,dont go inside if
      if ((typeof isLike === 'boolean' && isLike !== existingFeedback.isLike) || (isLike === null && existingFeedback.isLike !== null)) {
        // suppose if existingFeedback.isLike is true and isLike is false,then decrement likeCount by 1
        if (existingFeedback.isLike === true) {
          liveStream.likeCount = Math.max((liveStream.likeCount || 0) - 1, 0)
        }

        // suppose if existingFeedback.isLike is false and isLike is true,then increment likeCount by 1
        if (isLike === true) {
          liveStream.likeCount = (liveStream.likeCount || 0) + 1
        }

        existingFeedback.isLike = isLike
      }

      if (typeof report === 'boolean') {
        existingFeedback.report = report
      }

      await existingFeedback.save({ transaction: sequelizeTransaction })
    } else {
      // New feedback — only increment likeCount if isLike is true
      if (isLike === true) {
        liveStream.likeCount = (liveStream.likeCount || 0) + 1
      }

      await LiveStreamFeedback.create({
        userId,
        liveStreamId: liveStream.id,
        isLike: typeof isLike === 'boolean' ? isLike : null,
        report: !!report
      }, { transaction: sequelizeTransaction })
    }

    // Save the updated likeCount
    await liveStream.save({ transaction: sequelizeTransaction })

    return { message: existingFeedback ? 'Feedback updated successfully' : 'Feedback created successfully' }
  }
}
