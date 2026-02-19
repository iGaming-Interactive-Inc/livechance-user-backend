import ajv from '../../../libs/ajv'
import { BET_RESULT } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import { QueryTypes } from 'sequelize'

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
      },
      sequelize,
      auth: { id: userId }
    } = this.context

    const { meetingId, limit, offset } = this.args

    try {
      // Validate meetingId
      if (!meetingId || meetingId.trim() === '') {
        return this.addError('InvalidMeetingErrorType', 'Meeting ID is required and cannot be empty')
      }

      // 1️⃣ Fetch aggregated winning and losing amounts using optimized raw SQL query
      // This fetches ALL records at once without pagination for complete totals
      const aggregatedQuery = `
        SELECT
          arb."user_id" as "userId",
          u."user_name" as "userName",
          arb."currency_id" as "currencyId",
          c."code" as "currencyCode",
          g."id" as "gameId",
          g."name" as "gameName",
          COALESCE(SUM(CASE WHEN arb."result" = :wonResult THEN arb."winning_amount" ELSE 0 END), 0) as "totalWinningAmount",
          COALESCE(SUM(CASE WHEN arb."result" = :lostResult THEN arb."bet_amount" ELSE 0 END), 0) as "totalLosingAmount",
          COALESCE(SUM(CASE WHEN arb."result" = :wonResult THEN arb."winning_amount" ELSE 0 END), 0) -
          COALESCE(SUM(CASE WHEN arb."result" = :lostResult THEN arb."bet_amount" ELSE 0 END), 0) as "netProfit",
          COUNT(CASE WHEN arb."result" = :wonResult THEN 1 END) as "totalWins",
          COUNT(CASE WHEN arb."result" = :lostResult THEN 1 END) as "totalLosses",
          COUNT(*) as "totalBets"
        FROM "atomic_roulette_bets" arb
        INNER JOIN "users" u ON arb."user_id" = u."id"
        INNER JOIN "currencies" c ON arb."currency_id" = c."id"
        INNER JOIN "games" g ON arb."game_id" = g."id"
        WHERE arb."meeting_id" = :meetingId
          AND arb."result" IN (:wonResult, :lostResult)
        GROUP BY arb."user_id", u."user_name", arb."currency_id", c."code", g."id", g."name"
        ORDER BY "netProfit" DESC, "totalWinningAmount" DESC
      `

      const aggregatedResults = await sequelize.query(aggregatedQuery, {
        replacements: {
          meetingId,
          wonResult: BET_RESULT.WON,
          lostResult: BET_RESULT.LOST
        },
        type: QueryTypes.SELECT
      })

      // 2️⃣ Fetch paginated individual bet details for display
      const rouletteBets = await AtomicRouletteBetModel.findAndCountAll({
        where: {
          result: BET_RESULT.WON,
          meetingId,
          currencyId: 1
        },
        attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount', 'betType', 'result', 'createdAt'],
        limit: parseInt(limit) || 10,
        offset: parseInt(offset) || 0,
        include: [
          { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
          { model: GameModel, attributes: ['id', 'name'], as: 'game' }
        ],
        order: [['winningAmount', 'DESC']]
      })

      const rows = rouletteBets.rows.map(bet => bet?.toJSON()) || []

      const rouletteBetsGc = await AtomicRouletteBetModel.findAndCountAll({
        where: {
          result: BET_RESULT.WON,
          meetingId,
          currencyId: 2
        },
        attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount', 'betType', 'result', 'createdAt'],
        limit: parseInt(limit) || 10,
        offset: parseInt(offset) || 0,
        include: [
          { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
          { model: GameModel, attributes: ['id', 'name'], as: 'game' }
        ],
        order: [['winningAmount', 'DESC']]
      })

      const rowsGc = rouletteBetsGc.rows.map(bet => bet?.toJSON()) || []

      const myBetsSc = await AtomicRouletteBetModel.findAndCountAll({
        where: {
          meetingId,
          userId,
          currencyId: 1
        },
        attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount', 'betType', 'result', 'createdAt'],
        limit: parseInt(limit) || 10,
        offset: parseInt(offset) || 0,
        include: [
          { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
          { model: GameModel, attributes: ['id', 'name'], as: 'game' }
        ],
        order: [['createdAt', 'DESC']]
      })

      const myRowsSc = myBetsSc.rows.map(bet => bet?.toJSON()) || []
      const myWinningRowsSc = myRowsSc.filter(bet => Number(bet?.winningAmount || 0) > 0)

      const myBetsGc = await AtomicRouletteBetModel.findAndCountAll({
        where: {
          meetingId,
          userId,
          currencyId: 2
        },
        attributes: ['userId', 'winningAmount', 'currencyId', 'id', 'betAmount', 'betType', 'result', 'createdAt'],
        limit: parseInt(limit) || 10,
        offset: parseInt(offset) || 0,
        include: [
          { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
          { model: GameModel, attributes: ['id', 'name'], as: 'game' }
        ],
        order: [['createdAt', 'DESC']]
      })

      const myRowsGc = myBetsGc.rows.map(bet => bet?.toJSON()) || []
      const myWinningRowsGc = myRowsGc.filter(bet => Number(bet?.winningAmount || 0) > 0)

      // 3️⃣ Format aggregated results for response
      const totalsRows = aggregatedResults.map(row => {
        if (parseFloat(row.totalWinningAmount) > 0) {
          return ({
            user: {
              userId: row.userId,
              userName: row.userName,
              totalWinningAmount: parseFloat(row.totalWinningAmount) || 0,
              totalLosingAmount: parseFloat(row.totalLosingAmount) || 0,
              netProfit: parseFloat(row.netProfit) || 0,
              totalWins: parseInt(row.totalWins) || 0,
              totalLosses: parseInt(row.totalLosses) || 0,
              totalBets: parseInt(row.totalBets) || 0,
              currencyId: row.currencyId,
              currencyCode: row.currencyCode
            },
            game: {
              id: row.gameId,
              name: row.gameName
            }
          })
        }
      })

      const totalsRowsSorted = totalsRows
        .filter(Boolean)
        .sort((a, b) => (b.user.totalWinningAmount || 0) - (a.user.totalWinningAmount || 0))

      const totalsByCurrency = totalsRowsSorted.reduce((acc, item) => {
        const currencyKey = String(item.user.currencyId)
        if (!acc[currencyKey]) acc[currencyKey] = []
        acc[currencyKey].push(item)
        return acc
      }, {})

      return {
        totalsRows: totalsRowsSorted, // Complete aggregated data (all users, all currencies (GC, SC))
        rows, // Paginated winning bet details for Sweep Coin
        rowsGc, // Paginated winning bet details for Gold Coin
        count: rouletteBets.count,
        me: {
          sc: { rows: myWinningRowsSc, count: myWinningRowsSc.length },
          gc: { rows: myWinningRowsGc, count: myWinningRowsGc.length }
        },
        wins: {
          sc: { rows, count: rouletteBets.count },
          gc: { rows: rowsGc, count: rouletteBetsGc.count }
        },
        totals: totalsRowsSorted,
        totalsByCurrency,
        // totalUsers: aggregatedResults.length,
        // paginatedBets: {
        //   limit: parseInt(limit) || 10,
        //   offset: parseInt(offset) || 0
        // }
      }
    } catch (error) {
      console.error('Error in AtomicRouletteTopWinsService:', error)
      return this.addError('SomethingWentWrongErrorType', 'Error in fetching top wins for Atomic Roulette')
    }
  }
}
