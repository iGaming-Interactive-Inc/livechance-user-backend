import { BET_RESULT } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
/**
 * @export
 * @class GetRouletteGameMyBetsService
 * @extends {ServiceBase}
 */
export default class GetRouletteGameMyBetsService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        RouletteGameBet: RouletteGameBetModel,
        User: UserModel,
        Game: GameModel
      },
      auth: {
        id: userId
      }
    } = this.context

    const { limit, page } = this.args

    let offset = 0

    if (page && limit) {
      offset = (page - 1) * limit
    }

    const rouletteGameBets = await RouletteGameBetModel.findAndCountAll({
      where: {
        userId,
        result: [BET_RESULT.WON, BET_RESULT.LOST]
      },
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      include: [
        { model: UserModel, attributes: ['userName'], as: 'user' },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    })

    return {
      count: rouletteGameBets.count,
      rows: rouletteGameBets.rows || []
    }
  }
}
