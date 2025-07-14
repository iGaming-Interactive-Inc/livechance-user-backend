import { Op } from 'sequelize'
import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'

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
 * @class BlackJackGetMyBetsService
 * @extends {ServiceBase}
 */
export default class BlackJackGetMyBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        BlackJackGameBet: BlackJackGameBetModel,
        Game: GameModel,
        User: UserModel
      },
      auth: {
        id: userId
      }
    } = this.context

    const blackJackGameBets = await BlackJackGameBetModel.findAndCountAll({
      where: { userId, result: { [Op.not]: null } },
      include: [
        { model: UserModel, as: 'user' },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ],
      order: [['createdAt', 'DESC']],
      limit: this.args.limit,
      offset: this.args.offset
    })

    return {
      count: blackJackGameBets.count,
      rows: blackJackGameBets.rows.map(blackJackGameBet => blackJackGameBet?.toJSON()) || []
    }
  }
}
