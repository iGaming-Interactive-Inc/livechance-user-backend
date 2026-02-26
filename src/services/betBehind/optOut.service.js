import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

/**
 * Viewer opts out of bet-behind. Sets session inactive so they won't be
 * included in the next round. Does NOT refund any pending bets (those
 * resolve normally).
 *
 * @export
 * @class BetBehindOptOutService
 * @extends {ServiceBase}
 */
export default class BetBehindOptOutService extends ServiceBase {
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

    const { meetingId } = this.args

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

    await session.update({ isActive: false }, { transaction: sequelizeTransaction })

    const activeCount = await BetBehindSessionModel.count({
      where: { streamerId: session.streamerId, meetingId, isActive: true },
      transaction: sequelizeTransaction
    })

    BetBehindEmitter.emitViewerLeft(meetingId, {
      userId,
      activeViewerCount: activeCount
    })

    return { message: 'Opted out successfully', activeViewerCount: activeCount }
  }
}
