import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'
import TequityGameLaunchService from '../tequityOriginals/tequityGameLaunch.service'
import VegasGameLaunchService from '../vegasSoftware/vegasGameLaunch.service'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    gameCode: { type: 'string' },
    provider: { type: 'string', enum: ['tequity', 'vegas'] },
    currency: { type: 'string' }
  },
  required: ['meetingId', 'gameCode', 'provider']
}

const constraints = ajv.compile(schema)

/**
 * Streamer selects a casino game (Baccarat/Blackjack) for the live stream.
 * Updates LiveStreamMetadata, clears any Atomic Roulette activeGameId,
 * and returns the game launch URL for the iframe.
 *
 * @export
 * @class BetBehindSelectCasinoGameService
 * @extends {ServiceBase}
 */
export default class BetBehindSelectCasinoGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        LiveStreamMetadata: LiveStreamModel
      },
      auth: { id: streamerId },
      sequelizeTransaction
    } = this.context

    const { meetingId, gameCode, provider, currency } = this.args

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

    // Set casino game fields, clear Atomic Roulette game
    await liveStream.update({
      activeCasinoGameCode: gameCode,
      activeCasinoProvider: provider,
      activeGameId: null
    }, { transaction: sequelizeTransaction })

    // Get game launch URL via provider-specific launch service
    let launchData = null
    if (provider === 'tequity') {
      const { result, successful, errors } = await TequityGameLaunchService.execute({
        gameCode,
        currency: currency || 'sc'
      }, this.context)

      if (successful) {
        launchData = result
      } else {
        return this.addError('GameLaunchFailedErrorType', `Failed to launch game: ${JSON.stringify(errors)}`)
      }
    } else if (provider === 'vegas') {
      const { result, successful, errors } = await VegasGameLaunchService.execute({
        gameCode,
        currency: currency || 'sc'
      }, this.context)

      if (successful) {
        launchData = result
      } else {
        return this.addError('GameLaunchFailedErrorType', `Failed to launch game: ${JSON.stringify(errors)}`)
      }
    }

    BetBehindEmitter.emitGameSelected(meetingId, {
      gameCode,
      provider,
      gameName: launchData?.gameName || gameCode
    })

    return {
      liveStream,
      launchData,
      message: 'Casino game selected'
    }
  }
}
