import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'
import { BET_RESULT } from '../../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    betId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class RouletteGameBet
 * sService
 * @extends {ServiceBase}
 */
export default class RouletteGameBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        RouletteGameBet: RouletteGameBetModel,
        Game: GameModel,
        User: UserModel
      }
    } = this.context

    const rouletteGameBets = await RouletteGameBetModel.findOne({
      where: { id: this.args.betId, result: BET_RESULT.WON },
      include: [
        { model: UserModel, as: 'user' },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    })

    return {
      bets: rouletteGameBets?.toJSON() || []
    }
  }
}
