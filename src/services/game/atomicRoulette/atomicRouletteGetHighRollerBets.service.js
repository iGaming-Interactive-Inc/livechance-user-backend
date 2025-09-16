import { Sequelize } from '../../../db/models'
import ajv from '../../../libs/ajv'
import { BET_RESULT, TOP_BET_TYPE } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import AtomicRouletteEmitter from '../../../socket-resources/emitters/atomicRoulette.emitter'
// import AtomicRouletteEmitter from '../../../socket-resources/emitters/atomicRoulette.emitter'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' },
    type: { type: 'string', enum: [TOP_BET_TYPE.BIGGEST_WIN, TOP_BET_TYPE.HUGE_WIN] },
    meetingId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class RouletteGetHighRollerBetsService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteGetHighRollerBetsService extends ServiceBase {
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
    let orderBy = []

    if (TOP_BET_TYPE.HUGE_WIN === this.args.type) {
      orderBy = ['winningAmount', 'DESC']
    } else {
      orderBy = [Sequelize.literal('profit'), 'DESC']
    }

    const rouletteBets = await AtomicRouletteBetModel.findAndCountAll({
      where: {
        result: BET_RESULT.WON,
        meetingId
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
        { model: GameModel, attributes: ['id', 'name'], as: 'game' },
        { model: HostModel, attributes: ['id', 'userName'], as: 'host' }
      ],
      group: ['AtomicRouletteBet.id', 'user.id', 'game.id', 'host.id']
    })
    if (rouletteBets.count.length > 0) {
      AtomicRouletteEmitter.emitAtomicRouletteTopBets(rouletteBets, meetingId)
    } else {
      AtomicRouletteEmitter.emitAtomicRouletteTopBets([], meetingId)
    }

    return {
      count: rouletteBets.count.length,
      rows: rouletteBets.rows.map(bet => bet?.toJSON()) || []
    }
  }
}
