import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'

const schema = {
  type: 'object',
  properties: {
    streamerId: { type: ['string', 'number'] },
    meetingId: { type: 'string' },
    betAmount: { type: 'number', minimum: 0.01 },
    currencyId: { type: ['string', 'number'] },
    maxRounds: { type: ['integer', 'null'], minimum: 1 }
  },
  required: ['streamerId', 'meetingId', 'betAmount']
}

const constraints = ajv.compile(schema)

/**
 * Viewer opts into bet-behind for a streamer's live casino game.
 * If they already have an inactive session, reactivate it with updated betAmount.
 *
 * @export
 * @class BetBehindOptInService
 * @extends {ServiceBase}
 */
export default class BetBehindOptInService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        LiveStreamMetadata: LiveStreamModel,
        BetBehindSession: BetBehindSessionModel,
        Wallet: WalletModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { streamerId, meetingId, betAmount, currencyId, maxRounds } = this.args

    // Validate streamer has active casino game
    const liveStream = await LiveStreamModel.findOne({
      where: {
        userId: streamerId,
        meetingId,
        isLiveStreamActive: true
      },
      transaction: sequelizeTransaction
    })

    if (!liveStream || !liveStream.activeCasinoProvider) {
      return this.addError('NoCasinoGameActiveErrorType', 'Streamer does not have an active casino game')
    }

    // Validate viewer has sufficient balance
    const viewerWallet = await WalletModel.findOne({
      where: { ownerId: userId, primary: true },
      transaction: sequelizeTransaction
    })

    if (!viewerWallet || parseFloat(viewerWallet.amount) < betAmount) {
      return this.addError('InsufficientBalanceErrorType', 'Insufficient wallet balance')
    }

    // Upsert: reactivate existing session or create new
    let session = await BetBehindSessionModel.findOne({
      where: {
        userId,
        streamerId,
        meetingId
      },
      transaction: sequelizeTransaction
    })

    if (session) {
      await session.update({
        isActive: true,
        betAmount,
        currencyId: currencyId || viewerWallet.currencyId,
        maxRounds: maxRounds !== undefined ? maxRounds : null,
        roundsPlayed: 0
      }, { transaction: sequelizeTransaction })
    } else {
      session = await BetBehindSessionModel.create({
        userId,
        streamerId,
        meetingId,
        betAmount,
        isActive: true,
        currencyId: currencyId || viewerWallet.currencyId,
        maxRounds: maxRounds || null,
        roundsPlayed: 0
      }, { transaction: sequelizeTransaction })
    }

    // Count active viewers for the emitter
    const activeCount = await BetBehindSessionModel.count({
      where: { streamerId, meetingId, isActive: true },
      transaction: sequelizeTransaction
    })

    BetBehindEmitter.emitViewerJoined(meetingId, {
      userId,
      betAmount,
      activeViewerCount: activeCount
    })

    return { session, activeViewerCount: activeCount }
  }
}
