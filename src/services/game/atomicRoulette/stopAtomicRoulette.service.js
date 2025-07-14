import ServiceBase from '../../../libs/serviceBase'
import { Sequelize } from '../../../db/models'
import { ROULETTE_GAME_STATE } from '../../../libs/constants'

/**
 *
 *
 * @export
 * @class StopAtomicRouletteRoundService
 * @extends {ServiceBase}
 */
export default class StopAtomicRouletteRoundService extends ServiceBase {
  async run () {
    const {
      dbModels: { AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel },
      sequelizeTransaction
    } = this.context

    const roundDetail = await AtomicRouletteRoundDetailModel.findOne({
      where: {
        roundId: this.args.roundId,
        userId: this.args.userId,
        roundState: { [Sequelize.Op.in]: [ROULETTE_GAME_STATE.STARTED] }
      },
      transaction: sequelizeTransaction
    })

    if (!roundDetail) {
      this.addError('InvalidGameRoundErrorType', `no round found with details roundId ${this.args.roundId}`)
      return
    }

    roundDetail.roundState = ROULETTE_GAME_STATE.STOPPED
    await roundDetail.save({ transaction: sequelizeTransaction })

    await sequelizeTransaction?.commit()

    return roundDetail?.toJSON() || {}
  }
}
