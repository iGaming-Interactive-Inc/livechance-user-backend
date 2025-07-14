import ServiceBase from '../../libs/serviceBase'
import { fn, literal } from 'sequelize'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    liveStreamId: { type: 'number' }
  },
  required: ['liveStreamId'],
  additionalProperties: false
}

const constraints = ajv.compile(schema)

export default class GetLikeCount extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamFeedback },
      sequelizeTransaction
    } = this.context
    try {
      const { liveStreamId } = this.args
      const feedbackCounts = await LiveStreamFeedback.findOne({
        attributes: [
          [fn('COUNT', literal('CASE WHEN "is_like" = true THEN 1 END')), 'likes'],
          [fn('COUNT', literal('CASE WHEN "is_like" = false THEN 1 END')), 'dislikes']
        ],
        where: { liveStreamId },
        raw: true,
        transaction: sequelizeTransaction
      })

      return {
        liveStreamId,
        likes: parseInt(feedbackCounts.likes, 10),
        dislikes: parseInt(feedbackCounts.dislikes, 10)
      }
    } catch (error) {
      this.logger.error('Error in GetLikeCount service:', error)
      throw new Error('Failed to retrieve like count')
    }
  }
}
