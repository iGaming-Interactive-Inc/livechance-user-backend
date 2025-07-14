import ServiceBase from '../../libs/serviceBase'
import { fn, literal } from 'sequelize'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    userId: { type: 'number' }
  },
  required: ['userId'],
  additionalProperties: false
}

const constraints = ajv.compile(schema)

export default class GetTotalLikeCount extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamFeedback },
      sequelizeTransaction
    } = this.context
    try {
      const { userId } = this.args
      const feedbackCounts = await LiveStreamFeedback.findOne({
        attributes: [
          [fn('COUNT', literal('*')), 'likes']
        ],
        where: {
          userId,
          is_like: true
        },
        raw: true,
        transaction: sequelizeTransaction
      })

      return {
        userId,
        likes: parseInt(feedbackCounts.likes, 10)
      }
    } catch (error) {
      this.logger.error('Error in GetLikeCount service:', error)
      throw new Error('Failed to retrieve like count')
    }
  }
}
