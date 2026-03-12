import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import RestartAtomicRouletteService from '../game/atomicRoulette/restartAtomicRoulette.service'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'
import { DEFAULT_GAME_ID } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    gameId: { type: 'number' },
    meetingId: { type: 'string' }
  },
  required: ['gameId', 'meetingId']
}

const constraints = ajv.compile(schema)

export default class GuestSelectGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel },
      sequelizeTransaction
    } = this.context

    const { gameId, meetingId } = this.args

    if (gameId !== DEFAULT_GAME_ID.ATOMIC_ROULETTE) {
      return this.addError('GameNotFoundErrorType', 'This game is not available yet')
    }

    const liveStream = await LiveStreamModel.findOne({
      where: { meetingId, isLiveStreamActive: true },
      transaction: sequelizeTransaction
    })
    if (!liveStream) return this.addError('ActiveLiveStreamNotFoundErrorType')

    if (liveStream.activeGameId) {
      return this.addError('SomethingWentWrongErrorType', 'A game is already active on this stream')
    }

    await liveStream.update(
      { activeGameId: gameId },
      { transaction: sequelizeTransaction }
    )

    const isCreatorMode = liveStream.moreDetails?.isCreatorMode || false
    const guestId = liveStream.moreDetails?.guestId

    const restartRound = await RestartAtomicRouletteService.run(
      {
        userId: guestId,
        isLiveStreamingActive: true,
        meetingId,
        isCreatorMode
      },
      this.context
    )

    if (!restartRound) {
      await liveStream.update(
        { activeGameId: null },
        { transaction: sequelizeTransaction }
      )
      return this.addError('SomethingWentWrongErrorType', 'Unable to start game round')
    }

    AtomicRouletteEmitter.emitGameSelected({
      meetingId,
      gameId,
      message: 'Game selected'
    })

    return { message: 'Game selected', gameId }
  }
}
