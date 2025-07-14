import { CRASH_GAME, DEFAULT_GAME_ID } from '../../../libs/constants'
import { crashGameResult } from '../../../utils/game.utils'
import md5 from 'md5'
import ServiceBase from '../../../libs/serviceBase'
import ajv from '../../../libs/ajv'
import GameSettingsService from '../common/gameSettings.service'

const schema = {
  type: 'object',
  properties: {
    roundHash: { type: 'string' }
  },
  required: ['roundHash']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to check crash game provable fair
 * @export
 * @class CheckProvableFairService
 * @extends {ServiceBase}
 */
export default class CheckProvableFairService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        CrashGameRoundDetail: CrashGameRoundDetailModel
      },
      sequelizeTransaction
    } = this.context

    const { roundHash } = this.args

    const roundDetails = await CrashGameRoundDetailModel.findOne({
      where: {
        roundHash
      },
      transaction: sequelizeTransaction
    })

    let settings

    if (roundDetails) {
      settings = JSON.parse(roundDetails.dataValues.currentGameSettings)
    } else {
      const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.CRASH.toString() }, this.context)).result
      settings = {
        houseEdge: gameSettings.houseEdge,
        minOdd: gameSettings.minOdd,
        maxOdd: gameSettings.maxOdds
      }
    }

    const result = crashGameResult(roundHash, CRASH_GAME.CLIENT_SEED, settings)

    const hashStr = `${parseFloat(result).toFixed(2)}-${roundHash}`
    const sign = md5(hashStr)

    return { crashRate: result, signature: sign }
  }
}
