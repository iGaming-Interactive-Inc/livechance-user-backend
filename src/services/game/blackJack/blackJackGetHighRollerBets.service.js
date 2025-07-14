import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'
import { TOP_BET_TYPE, BET_RESULT } from '../../../libs/constants'
import { Sequelize } from '../../../db/models'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' },
    type: { type: 'string', enum: [TOP_BET_TYPE.BIGGEST_WIN, TOP_BET_TYPE.HUGE_WIN] }
  }
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class BlackJackGetHighRollerBetsService
 * @extends {ServiceBase}
 */
export default class BlackJackGetHighRollerBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        BlackJackGameBet: BlackJackGameBetModel,
        Game: GameModel,
        User: UserModel
      }
    } = this.context

    let orderBy = []

    if (TOP_BET_TYPE.HUGE_WIN === this.args.type) {
      orderBy = ['winningAmount', 'DESC']
    } else {
      orderBy = [Sequelize.literal('profit'), 'DESC']
    }

    const blackJackBets = await BlackJackGameBetModel.findAndCountAll({
      where: {
        result: BET_RESULT.WON
      },
      attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId', [Sequelize.literal(`(
        sum(coalesce("winning_amount", 0)) -  sum(coalesce("bet_amount", 0))
      )`),
      'profit']],
      order: [orderBy],
      limit: this.args.limit,
      offset: this.args.offset,
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ],
      group: ['BlackJackGameBet.id', 'user.id', 'game.id']
    })

    return {
      count: blackJackBets.count.length,
      rows: blackJackBets.rows.map(bet => bet?.toJSON()) || []
    }
  }
}
