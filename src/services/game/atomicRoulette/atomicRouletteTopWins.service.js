import ajv from '../../../libs/ajv'
import { BET_RESULT } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' },
    meetingId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class RouletteGetHighRollerBetsService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteTopWinsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        AtomicRouletteBet: AtomicRouletteBetModel,
        User: UserModel,
        Game: GameModel,
        Host: HostModel
      }
    } = this.context

    const { meetingId } = this.args

    const rouletteBets = await AtomicRouletteBetModel.findAndCountAll({
      where: {
        result: BET_RESULT.WON,
        meetingId
      },
      attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount'],
      limit: this.args.limit || 100,
      offset: this.args.offset || 0,
      include: [
        { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' },
        { model: HostModel, attributes: ['id', 'userName'], as: 'host' }

      ],
      // group: ['actioneeId', 'user.id', 'game.id', 'currencyId', 'AtomicRouletteBet.winning_amount'],
      group: ['userId', 'user.id', 'game.id', 'currencyId', 'AtomicRouletteBet.id', 'host.id'],
      order: [['winningAmount', 'DESC']]
    })

    return {
      count: rouletteBets.count.length,
      rows: rouletteBets.rows.map(bet => bet?.toJSON()) || []
    }
  }
}
