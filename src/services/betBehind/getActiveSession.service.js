import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

/**
 * Returns the viewer's current bet-behind session state plus recent round
 * history (last 10 rounds with their personal bet results).
 *
 * @export
 * @class BetBehindGetActiveSessionService
 * @extends {ServiceBase}
 */
export default class BetBehindGetActiveSessionService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        BetBehindSession: BetBehindSessionModel,
        BetBehindRound: BetBehindRoundModel,
        BetBehindBet: BetBehindBetModel,
        LiveStreamMetadata: LiveStreamModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { meetingId } = this.args

    // Get the viewer's active session
    const session = await BetBehindSessionModel.findOne({
      where: { userId, meetingId },
      transaction: sequelizeTransaction
    })

    // Get stream metadata to check if casino game is active
    const liveStream = await LiveStreamModel.findOne({
      where: { meetingId, isLiveStreamActive: true },
      attributes: ['activeCasinoGameCode', 'activeCasinoProvider', 'isScreenSharing', 'userId'],
      transaction: sequelizeTransaction
    })

    // Get recent rounds for this stream
    const recentRounds = await BetBehindRoundModel.findAll({
      where: { meetingId },
      order: [['createdAt', 'DESC']],
      limit: 10,
      include: [{
        model: BetBehindBetModel,
        as: 'bets',
        where: { userId },
        required: false
      }],
      transaction: sequelizeTransaction
    })

    // Count active viewers
    let activeViewerCount = 0
    if (liveStream) {
      activeViewerCount = await BetBehindSessionModel.count({
        where: { streamerId: liveStream.userId, meetingId, isActive: true },
        transaction: sequelizeTransaction
      })
    }

    return {
      session,
      casinoGame: liveStream ? {
        gameCode: liveStream.activeCasinoGameCode,
        provider: liveStream.activeCasinoProvider,
        isScreenSharing: liveStream.isScreenSharing
      } : null,
      recentRounds,
      activeViewerCount
    }
  }
}
