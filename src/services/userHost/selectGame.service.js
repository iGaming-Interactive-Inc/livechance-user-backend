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

export default class SelectGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel, User: UserModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { gameId, meetingId } = this.args

    // Only Atomic Roulette is playable right now
    if (gameId !== DEFAULT_GAME_ID.ATOMIC_ROULETTE) {
      return this.addError('GameNotFoundErrorType', 'This game is not available yet')
    }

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

    // Don't allow selecting a game if one is already active
    if (liveStream.activeGameId) {
      return this.addError('SomethingWentWrongErrorType', 'A game is already active on this stream')
    }

    // Set the active game
    await liveStream.update(
      { activeGameId: gameId },
      { transaction: sequelizeTransaction }
    )

    // Start the game loop (same as what publishLiveStream used to do)
    const isCreatorMode = liveStream.moreDetails?.isCreatorMode || false
    const restartRound = await RestartAtomicRouletteService.run(
      {
        userId,
        isLiveStreamingActive: true,
        meetingId,
        isCreatorMode
      },
      this.context
    )

    if (!restartRound) {
      // Rollback the game selection if game loop fails to start
      await liveStream.update(
        { activeGameId: null },
        { transaction: sequelizeTransaction }
      )
      return this.addError('SomethingWentWrongErrorType', 'Unable to start game round')
    }

    // Notify all viewers that a game was selected
    AtomicRouletteEmitter.emitGameSelected({
      meetingId,
      gameId,
      message: 'Game selected'
    })

    return { message: 'Game selected', gameId }
  }
}
