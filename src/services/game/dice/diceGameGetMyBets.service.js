import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'
import { BET_RESULT } from '../../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class DiceGameGetMyBetsService
 * @extends {ServiceBase}
 */
export default class DiceGameGetMyBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        DiceGameBet: DiceGameBetModel,
        Game: GameModel,
        User: UserModel
      },
      auth: {
        id: userId
      }
    } = this.context

    const diceGameBets = await DiceGameBetModel.findAndCountAll({
      where: { userId, result: [BET_RESULT.WON, BET_RESULT.LOST] },
      order: [['createdAt', 'DESC']],
      limit: this.args.limit,
      offset: this.args.offset,
      include: [
        { model: UserModel, attributes: ['userName'], as: 'user' },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    })

    return {
      count: diceGameBets.count,
      rows: diceGameBets.rows || []
    }
  }
}
