import { BET_RESULT, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import { Op } from 'sequelize'

/**
 * @export
 * @class AtomicRouletteGetAllHostPlacedBetsService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteGetAllPlacedHostBetsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        AtomicRouletteBet: AtomicRouletteBetModel,
        Host: HostModel,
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
      attributes: ['id', 'actioneeType', 'actioneeId', 'gameId', 'roundId', 'betDetails', 'betAmount', 'winningNumber', 'winningAmount', 'result', 'currencyId', 'betType'],
      transaction: sequelizeTransaction
    })

    const enrichedBets = await Promise.all(
      bets.map(async (bet) => {
        if (bet.actioneeType === USER_TYPES.USER) {
          return {
            ...bet.toJSON(),
            user: await UserModel.findOne({
              where: { id: bet.actioneeId },
              attributes: ['id', 'email', 'userName', 'firstName', 'lastName'],
              transaction: sequelizeTransaction
            })
          }
        } else if (bet.actioneeType === USER_TYPES.HOST) {
          return {
            ...bet.toJSON(),
            hostUser: await HostModel.findOne({
              where: { id: bet.actioneeId },
              attributes: ['id', 'email', 'userName', 'firstName', 'lastName', 'isLiveStreamingActive'],
              transaction: sequelizeTransaction
            })
          }
        }
        return bet.toJSON()
      })
    )

    return enrichedBets || []
  }
}
