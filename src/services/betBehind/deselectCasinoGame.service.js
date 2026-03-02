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
 * Streamer deselects the casino game. Blocks if any rounds are still pending.
 * Deactivates all sessions and clears the casino game from metadata.
 *
 * @export
 * @class BetBehindDeselectCasinoGameService
 * @extends {ServiceBase}
 */
export default class BetBehindDeselectCasinoGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        LiveStreamMetadata: LiveStreamModel,
        BetBehindSession: BetBehindSessionModel,
        BetBehindRound: BetBehindRoundModel
      },
      auth: { id: streamerId },
      sequelizeTransaction
    } = this.context

    const { meetingId } = this.args

    const liveStream = await LiveStreamModel.findOne({
      where: {
        userId: streamerId,
        meetingId,
        isLiveStreamActive: true
      },
      transaction: sequelizeTransaction
    })

    if (!liveStream) {
      return this.addError('NoActiveLiveStreamErrorType', 'No active live stream found')
    }

    // Block deselection if any rounds are still pending (e.g. Plinko mid-bet)
    const pendingRoundCount = await BetBehindRoundModel.count({
      where: {
        streamerId,
        meetingId,
        status: 'pending'
      },
      transaction: sequelizeTransaction
    })

    if (pendingRoundCount > 0) {
      return this.addError('PendingRoundsErrorType', 'Cannot end game while bets are still in play. Wait for all rounds to settle.')
    }

    // Deactivate all sessions
    await BetBehindSessionModel.update(
      { isActive: false },
      {
        where: { streamerId, meetingId, isActive: true },
        transaction: sequelizeTransaction
      }
    )

    // Clear casino game from metadata
    await liveStream.update({
      activeCasinoGameCode: null,
      activeCasinoProvider: null,
      isScreenSharing: false
    }, { transaction: sequelizeTransaction })

    BetBehindEmitter.emitGameDeselected(meetingId, { streamerId })

    return { message: 'Casino game deselected' }
  }
}
