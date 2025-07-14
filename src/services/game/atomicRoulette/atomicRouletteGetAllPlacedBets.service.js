import { BET_RESULT } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import { Op } from 'sequelize'

/**
 *
 *
 * @export
 * @class AtomicRouletteGetAllPlacedBetsService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteGetAllPlacedBetsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        AtomicRouletteBet: AtomicRouletteBetModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const whereCondition = {
      roundId: this.args.roundId,
      betType: this.args.betType,
      result: { [Op.or]: [BET_RESULT.PENDING, BET_RESULT.LOST, BET_RESULT.WON] }
    }

    const bets = await AtomicRouletteBetModel.findAll({
      where: whereCondition,
      include: {
        model: UserModel,
        as: 'user'
      },
      transaction: sequelizeTransaction
    })

    const jsonBets = bets.map(bet => bet?.toJSON())

    return jsonBets || []
  }
}
