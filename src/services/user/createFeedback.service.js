import moment from 'moment'
import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    feedbackText: { type: 'string' },
    rating: { type: 'number' }
  },
  required: ['feedbackText', 'rating']
}

const constraints = ajv.compile(schema)

export default class CreateFeedbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Feedbacks: FeedbackModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context
    const { feedbackText, rating } = this.args

    try {
      const previousFeedback = await FeedbackModel.findOne({
        where: { userId },
        order: [['updatedAt', 'DESC']],
        limit: 1,
        transaction: sequelizeTransaction
      })

      if (previousFeedback != null) {
        const updatedAtTime = moment(previousFeedback.updatedAt)
        const currentTime = moment()
        const timeDifferenceInMinutes = currentTime.diff(updatedAtTime, 'minutes')

        if (timeDifferenceInMinutes > 120) {
          return await FeedbackModel.create({
            feedbackText,
            rating,
            userId,
            transaction: sequelizeTransaction
          })
        } else {
          return this.addError('TryAgainAfterSomeTime', 'Please wait. Feedback can be submitted once every 2 hours.')
        }
      } else {
        return await FeedbackModel.create({
          feedbackText,
          rating,
          userId,
          transaction: sequelizeTransaction
        })
      }
    } catch (e) {
      return this.addError('SomethingWentWrongErrorType', 'Something went wrong')
    }
  }
}
