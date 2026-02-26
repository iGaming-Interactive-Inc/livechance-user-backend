import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    betAmount: { type: 'number', minimum: 0.01 }
  },
  required: ['meetingId', 'betAmount']
}

const constraints = ajv.compile(schema)

/**
 * Viewer updates their bet-behind amount. Takes effect on the next round.
 *
 * @export
 * @class BetBehindUpdateBetAmountService
 * @extends {ServiceBase}
 */
export default class BetBehindUpdateBetAmountService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        BetBehindSession: BetBehindSessionModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { meetingId, betAmount } = this.args

    const session = await BetBehindSessionModel.findOne({
      where: {
        userId,
        meetingId,
        isActive: true
      },
      transaction: sequelizeTransaction
    })

    if (!session) {
      return this.addError('NoActiveSessionErrorType', 'No active bet-behind session found')
    }

    await session.update({ betAmount }, { transaction: sequelizeTransaction })

    return { session, message: 'Bet amount updated' }
  }
}
