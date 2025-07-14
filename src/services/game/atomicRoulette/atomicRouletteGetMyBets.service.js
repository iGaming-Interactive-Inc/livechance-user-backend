import ajv from '../../../libs/ajv'
import { ROULETTE_GAME_STATE, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    actioneeType: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class AtomicRouletteGetMyBetsService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteGetMyBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { AtomicRouletteBet: AtomicRouletteBetModel, AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel },
      auth: { id: userId }
    } = this.context

    const { limit, offset, actioneeType } = this.args
    const atomicRouletteBets = await AtomicRouletteBetModel.findAndCountAll({
      where: {
        userId: userId,
        actioneeType: actioneeType || USER_TYPES.USER
      },
      order: [['createdAt', 'DESC']],
      limit: limit || 10,
      offset: offset || 0,
      include: {
        model: AtomicRouletteRoundDetailModel,
        as: 'atomicRouletteRoundDetail',
        where: { roundState: ROULETTE_GAME_STATE.STOPPED },
        required: true
      }
    })

    return {
      count: atomicRouletteBets.count,
      rows: atomicRouletteBets.rows.map(atomicRouletteBet => atomicRouletteBet?.toJSON()) || []
    }
  }
}
