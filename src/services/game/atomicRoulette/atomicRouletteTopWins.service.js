import ajv from '../../../libs/ajv'
import { BET_RESULT } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' },
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class AtomicRouletteTopWinsService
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
        Game: GameModel
      }
    } = this.context

    const { meetingId } = this.args

    // 1️⃣ Fetch raw bets
    const rouletteBets = await AtomicRouletteBetModel.findAndCountAll({
      where: {
        result: BET_RESULT.WON,
        meetingId
      },
      attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount', 'betType'],
      limit: this.args.limit || 100,
      offset: this.args.offset || 0,
      include: [
        { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ],
      order: [['winningAmount', 'DESC']]
    })

    const rows = rouletteBets.rows.map(bet => bet?.toJSON()) || []

    // 2️⃣ Group by userId AND currencyId → Calculate totals
    const totalsMap = {}
    for (const bet of rows) {
      const userId = bet.user.id
      const currencyId = bet.currencyId
      const key = `${userId}_${currencyId}`

      if (!totalsMap[key]) {
        totalsMap[key] = {
          user: {
            userId: bet.user.id,
            userName: bet.user.userName,
            totalWinningAmount: 0,
            currencyId: bet.currencyId
          },
          game: {
            id: bet.game.id,
            name: bet.game.name
          }
        }
      }
      totalsMap[key].user.totalWinningAmount += Number(bet.winningAmount)
    }

    // 3️⃣ Convert to array + sort by totalWinningAmount desc
    const totalsRows = Object.values(totalsMap)
      .sort((a, b) => b.user.totalWinningAmount - a.user.totalWinningAmount)

    return {
      totalsRows,
      count: rouletteBets.count,
      rows
    }
  }
}
