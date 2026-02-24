import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

export default class DeselectGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel, User: UserModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { meetingId } = this.args

    // Verify the user has an active stream
    const userDetails = await UserModel.findOne({
      where: { id: userId, isLiveStreamingActive: true },
      attributes: ['id', 'isLiveStreamingActive']
    })
    if (!userDetails) return this.addError('HostLiveStreamingIsNotActiveErrorType')

    const liveStream = await LiveStreamModel.findOne({
      where: { userId, meetingId, isLiveStreamActive: true },
      transaction: sequelizeTransaction
    })
    if (!liveStream) return this.addError('ActiveLiveStreamNotFoundErrorType')

    if (!liveStream.activeGameId) {
      return this.addError('SomethingWentWrongErrorType', 'No game is currently active on this stream')
    }

    const previousGameId = liveStream.activeGameId

    // Clear the active game — the game-engine loop will see this
    // and stop after the current round finishes (no abrupt cutoff)
    await liveStream.update(
      { activeGameId: null },
      { transaction: sequelizeTransaction }
    )

    // Notify all viewers that the game was deselected
    AtomicRouletteEmitter.emitGameDeselected({
      meetingId,
      previousGameId,
      message: 'Game deselected'
    })

    return { message: 'Game deselected', previousGameId }
  }
}
