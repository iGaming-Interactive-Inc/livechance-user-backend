import { Op } from 'sequelize'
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
 * @class DiceGameGetAllBetsService
 * @extends {ServiceBase}
 */
export default class DiceGameGetAllBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        DiceGameBet: DiceGameBetModel,
        User: UserModel,
        Game: GameModel
      }
    } = this.context

    const diceGameBets = await DiceGameBetModel.findAndCountAll({
      where: {
        result: {
          [Op.eq]: BET_RESULT.WON
        }
      },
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
      rows: diceGameBets.rows.map(user => user?.toJSON()) || []
    }
  }
}
