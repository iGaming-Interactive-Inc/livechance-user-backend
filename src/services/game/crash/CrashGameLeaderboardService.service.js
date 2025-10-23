
// ---------- CrashGameLeaderboardService ----------
// Service to fetch leaderboard data fro crashbet model and user model
import ServiceBase from '../../../libs/serviceBase'
import { Op, Sequelize } from 'sequelize'

export default class CrashGameLeaderboardService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        CrashGameBet: CrashGameBetModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    try {
      const leaderboardBets = await CrashGameBetModel.findAll({
        where: { winning_amount: { [Op.gt]: 0 } }, // only positive wins
        attributes: ['winning_amount', 'created_at', 'currency_id'],
        include: [
          {
            model: UserModel,
            as: 'user',
            attributes: ['id', 'userName']
          }
        ],
        order: [['created_at', 'DESC']], // ordering our data to be according to be in recent wis format
        limit: 15,
        transaction: sequelizeTransaction
      })

      const result = leaderboardBets.map(bet => bet.toJSON())

      return { result, successful: true, errors: [] }
    } catch (error) {
      return { result: null, successful: false, errors: [error.message] }
    }
  }
}
