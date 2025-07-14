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
 * @class BlackJackGetAllBetsService
 * @extends {ServiceBase}
 */
export default class BlackJackGetAllBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        BlackJackGameBet: BlackJackGameBetModel,
        User: UserModel,
        Game: GameModel
      }
    } = this.context

    const blackJackGameBets = await BlackJackGameBetModel.findAndCountAll({
      where: {
        result: {
          [Op.eq]: BET_RESULT.WON
        }
      },
      order: [['createdAt', 'DESC']],
      limit: this.args.limit,
      offset: this.args.offset,
      include: [
        { model: UserModel, as: 'user' },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    })

    return {
      count: blackJackGameBets.count,
      rows: blackJackGameBets.rows.map(user => user?.toJSON()) || []
    }
  }
}
