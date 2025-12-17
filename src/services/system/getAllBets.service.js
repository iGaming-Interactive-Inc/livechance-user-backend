import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import { ATOMIC_ROULETTE_BET_TYPES, BET_RESULT } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' }
  }
}

const constraints = ajv.compile(schema)

/**
 * GetAllBetsService
 *
 * Returns all winning bets across games plus casino "winning" rounds.
 *
 * Casino logic (Option A):
 *  - Group CasinoTransaction rows by (actioneeId + roundId)
 *  - Sum debit transactions as betAmount
 *  - Sum credit transactions as totalCredit
 *  - winningAmount = max(0, totalCredit - betAmount)
 *  - Only include groups where winningAmount > 0 (ONLY winning rounds)
 *
 * Output shape for each item matches the other bets:
 * {
 *   id,
 *   userId (or actioneeId for casino),
 *   createdAt,
 *   betAmount,
 *   winningAmount,
 *   result,
 *   currencyId,
 *   game: { id, name },
 *   user: { userName }
 * }
 */
export default class GetAllBetsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Game: GameModel,
        User: UserModel,
        DiceGameBet: DiceGameBetModel,
        CrashGameBet: CrashGameBetModel,
        RouletteGameBet: RouletteGameBetModel,
        BlackJackGameBet: BlackJackGameBetModel,
        AtomicRouletteBet: AtomicRouletteBetModel,
        CasinoTransaction: CasinoTransactionModel,
        CasinoGame: CasinoGameModel
      }
    } = this.context

    const limit = Number(this.args.limit)
    const offset = Number(this.args.offset)

    // ---------------------------------------------------------------------
    // Base DB query used for non-casino game models (we only want WON bets)
    // ---------------------------------------------------------------------
    const baseDbQuery = {
      where: {
        result: BET_RESULT.WON
      },
      attributes: ['id', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      include: [
        // Regular Game model has 'name' field
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    }

    // ---------------------------------------------------------------------
    // Fetch winning bets from each game model and include user info
    // ---------------------------------------------------------------------
    baseDbQuery.group = ['BlackJackGameBet.id', 'user.id', 'game.id']
    const blackJackBets = await BlackJackGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['DiceGameBet.id', 'user.id', 'game.id']
    const diceGameBets = await DiceGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['RouletteGameBet.id', 'user.id', 'game.id']
    const rouletteGameBets = await RouletteGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['CrashGameBet.id', 'user.id', 'game.id']
    const crashGameBets = await CrashGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    // ---------------------------------------------------------------------
    // Atomic Roulette bets (slightly different attributes in original)
    // ---------------------------------------------------------------------
    const atomicDbQuery = {
      where: {
        result: BET_RESULT.WON,
        betType: { [Op.ne]: ATOMIC_ROULETTE_BET_TYPES.HOST_BET_CREATOR_MODE }
      },
      attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    }

    const atomicRouletteRows = await AtomicRouletteBetModel.findAll({ ...atomicDbQuery })
    const atomicRouletteBets = atomicRouletteRows.map((bet) => ({ ...bet.get(), userId: bet.userId }))

    // ---------------------------------------------------------------------
    // CASINO TRANSACTIONS: fetch all transactions (we will group & filter)
    // ---------------------------------------------------------------------
    // Note: We fetch ALL casino transactions (no DB-side group) because
    // grouping by round to compute winningAmount is easier in JS and we
    // will filter to only winning rounds afterwards (Option A).
    // ---------------------------------------------------------------------
    const casinoTxRows = await CasinoTransactionModel.findAll({
      // no where clause: Get all users' casino transactions (GetAllBetsService is global)
      // If you want to restrict to a date range or other filters add them here.
      attributes: [
        'id',
        'actioneeId',
        'actioneeType',
        'gameId',
        'extraData',
        'eventId',
        'transactionType',
        'transactionId',
        'actionType',
        'time',
        'amount',
        'currencyId',
        'roundId',
        'roundClosed',
        'providerExtraData',
        'bonus',
        'createdAt'
      ],
      include: [
        // include the user that the transaction belongs to
        { model: UserModel, as: 'user', attributes: ['id', 'userName'] },

        // CasinoGame model: there is no `name` field, so alias `title` -> `name`
        {
          model: CasinoGameModel,
          as: 'game',
          attributes: [
            'id',
            ['title', 'name'] // alias so frontend sees `.game.name`
          ]
        }
      ],
      order: [['createdAt', 'DESC']]
    })

    // ---------------------------------------------------------------------
    // Group casino transactions by (actioneeId + roundId).
    // We'll use `${actioneeId}|${roundIdToUse}` as the grouping key.
    // If roundId is missing, fallback to tx id to avoid accidental merge.
    // ---------------------------------------------------------------------
    const roundMap = Object.create(null)

    casinoTxRows.forEach((tx) => {
      // normalize key
      const roundKeyId = tx.roundId || String(tx.id) // fallback
      const key = `${tx.actioneeId}|${roundKeyId}`

      if (!roundMap[key]) {
        roundMap[key] = {
          actioneeId: tx.actioneeId,
          sampleTx: tx, // keep one row to copy metadata (createdAt, user, game, currencyId)
          debitSum: 0,
          creditSum: 0
        }
      }

      // transactionType convention: treat 'debit' as bet placed, 'credit' as payout
      // adapt this if you have other transactionType values (refund, bonus, etc.)
      const txType = (tx.transactionType || '').toString().toLowerCase()

      if (txType === 'debit') {
        roundMap[key].debitSum += Number(tx.amount || 0)
      } else if (txType === 'credit') {
        roundMap[key].creditSum += Number(tx.amount || 0)
      } else {
        // If you have other types (refund/adjustment), decide policy.
        // For now: treat unknown types as credit if amount > 0? skip them.
        // Keep them out of sums by default to avoid accidental weighting.
      }
    })

    // ---------------------------------------------------------------------
    // Convert grouped rounds into normalized "bet" objects, only include
    // rounds where winningAmount > 0 per Option A (only winning casino rounds)
    // ---------------------------------------------------------------------
    const casinoResults = Object.values(roundMap)
      .map((r) => {
        const betAmount = r.debitSum
        const winningAmount = Math.max(0, r.creditSum - r.debitSum)

        return {
          id: r.sampleTx.id,
          userId: r.actioneeId,
          createdAt: r.sampleTx.createdAt,
          betAmount,
          winningAmount,
          // follow same result naming as other bets (we're only keeping winning rounds)
          result: winningAmount > 0 ? BET_RESULT.WON : BET_RESULT.LOST,
          currencyId: r.sampleTx.currencyId,
          game: r.sampleTx.game, // has { id, name } thanks to aliasing
          user: r.sampleTx.user
        }
      })
      // Option A: only keep winning rounds
      .filter((item) => Number(item.winningAmount || 0) > 0)

    // ---------------------------------------------------------------------
    // Merge all sources into single array, sort & paginate
    // ---------------------------------------------------------------------
    const combined = [
      ...blackJackBets,
      ...diceGameBets,
      ...rouletteGameBets,
      ...crashGameBets,
      ...atomicRouletteBets,
      ...casinoResults
    ]

    // Some rows are Sequelize model instances; normalize `.get()` where needed.
    // We'll convert any instance to plain objects so sorting and slicing are safe.
    const normalized = combined.map((row) => {
      if (row && typeof row.get === 'function') {
        return row.get()
      }
      return row
    })

    // Sort by createdAt descending (newest first)
    normalized.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

    // Final pagination: slice by limit & offset (offset applied as normal)
    const paginated = normalized.slice(offset, offset + limit)

    return { bets: paginated }
  }
}
