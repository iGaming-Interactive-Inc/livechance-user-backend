import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import { Sequelize } from 'sequelize'
import ServiceBase from '../../libs/serviceBase'
import { ATOMIC_ROULETTE_BET_TYPES, BET_RESULT, TOP_BET_TYPE } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' },
    type: { type: 'string', enum: [TOP_BET_TYPE.BIGGEST_WIN, TOP_BET_TYPE.HUGE_WIN] }
  }
}

const constraints = ajv.compile(schema)

/**
 * High Roller (Top Bets) Service
 *
 * Supports:
 *    - BIGGEST_WIN → Sorted by profit (win - bet)
 *    - HUGE_WIN → Sorted by winningAmount
 *
 * Includes:
 *    - Dice, Crash, Roulette, Blackjack bets (only WON)
 *    - Casino grouped winning rounds (calculated the same way as GetAllBetsService)
 *
 * Casino Logic:
 *  - Group by actioneeId + roundId
 *  - betAmount = sum(debit)
 *  - totalCredit = sum(credit)
 *  - winningAmount = totalCredit - betAmount
 *  - Only include if winningAmount > 0 (Option A)
 */
export default class GetHighRollerBetsService extends ServiceBase {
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

    // Determine sorting field
    let orderBy = []
    if (this.args.type === TOP_BET_TYPE.HUGE_WIN) {
      orderBy = ['winningAmount', 'DESC']
    } else {
      orderBy = [Sequelize.literal('profit'), 'DESC']
    }

    // -------------------------------
    // Base Query for Regular Game Bets
    // -------------------------------
    const baseDbQuery = {
      where: { result: BET_RESULT.WON },
      attributes: [
        'id',
        'userId',
        'createdAt',
        'betAmount',
        'winningAmount',
        'result',
        'currencyId',
        [
          Sequelize.literal(`
            (
              SUM(coalesce("winning_amount", 0)) -
              SUM(coalesce("bet_amount", 0))
            )
          `),
          'profit'
        ]
      ],
      limit,
      offset,
      order: [orderBy],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, as: 'game', attributes: ['id', 'name'] }
      ]
    }

    // Run all 5 queries in parallel instead of sequentially
    const [blackjack, dice, roulette, crash, atomicRouletteRows, casinoTxRows] = await Promise.all([
      BlackJackGameBetModel.findAll({ ...baseDbQuery, group: ['BlackJackGameBet.id', 'user.id', 'game.id'] }),
      DiceGameBetModel.findAll({ ...baseDbQuery, group: ['DiceGameBet.id', 'user.id', 'game.id'] }),
      RouletteGameBetModel.findAll({ ...baseDbQuery, group: ['RouletteGameBet.id', 'user.id', 'game.id'] }),
      CrashGameBetModel.findAll({ ...baseDbQuery, group: ['CrashGameBet.id', 'user.id', 'game.id'] }),
      // Atomic Roulette
      AtomicRouletteBetModel.findAll({
        where: {
          result: BET_RESULT.WON,
          betType: { [Op.ne]: ATOMIC_ROULETTE_BET_TYPES.HOST_BET_CREATOR_MODE }
        },
        attributes: [
          'id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId',
          [Sequelize.literal('(COALESCE("winning_amount", 0) - COALESCE("bet_amount", 0))'), 'profit']
        ],
        limit,
        offset,
        order: [orderBy],
        include: [
          { model: UserModel, as: 'user', attributes: ['userName'] },
          { model: GameModel, attributes: ['id', 'name'], as: 'game' }
        ]
      }),
      // Casino Transactions - add LIMIT to prevent loading entire table
      CasinoTransactionModel.findAll({
        attributes: [
          'id', 'actioneeId', 'transactionType', 'amount',
          'roundId', 'currencyId', 'createdAt', 'gameId'
        ],
        include: [
          { model: UserModel, as: 'user', attributes: ['id', 'userName'] },
          { model: CasinoGameModel, as: 'game', attributes: ['id', ['title', 'name']] }
        ],
        order: [['createdAt', 'DESC']],
        limit: limit * 20 // Fetch enough for grouping, not the entire table
      })
    ])

    // Group rows
    const roundMap = Object.create(null)

    casinoTxRows.forEach((tx) => {
      const roundIdentifier = tx.roundId || tx.id
      const key = `${tx.actioneeId}|${roundIdentifier}`

      if (!roundMap[key]) {
        roundMap[key] = {
          debitSum: 0,
          creditSum: 0,
          sampleTx: tx
        }
      }

      if (tx.transactionType?.toLowerCase() === 'debit') {
        roundMap[key].debitSum += Number(tx.amount || 0)
      } else if (tx.transactionType?.toLowerCase() === 'credit') {
        roundMap[key].creditSum += Number(tx.amount || 0)
      }
    })

    // Convert grouped rounds → final bet objects
    const casinoFinal = Object.values(roundMap)
      .map((r) => {
        const betAmount = r.debitSum
        const winningAmount = Math.max(0, r.creditSum - r.debitSum)
        const profit = winningAmount - betAmount

        return {
          id: r.sampleTx.id,
          userId: r.sampleTx.actioneeId,
          createdAt: r.sampleTx.createdAt,
          betAmount,
          winningAmount,
          result: winningAmount > 0 ? BET_RESULT.WON : BET_RESULT.LOST,
          currencyId: r.sampleTx.currencyId,
          profit,
          game: r.sampleTx.game,
          user: r.sampleTx.user
        }
      })
      .filter((row) => row.winningAmount > 0) // Only WINNING rounds (Option A)

    // -----------------------------------------
    // MERGE ALL DATA SOURCES
    // -----------------------------------------
    const data = [
      ...blackjack.map(b => b.toJSON()),
      ...dice.map(b => b.toJSON()),
      ...roulette.map(b => b.toJSON()),
      ...crash.map(b => b.toJSON()),
      ...atomicRouletteRows.map(b => b.toJSON()),
      ...casinoFinal
    ]

    // -----------------------------------------
    // Apply sorting logic
    // -----------------------------------------
    if (this.args.type === TOP_BET_TYPE.HUGE_WIN) {
      data.sort((a, b) => b.winningAmount - a.winningAmount)
    } else {
      data.sort((a, b) => b.profit - a.profit)
    }

    const bets = data.slice(0, limit)

    return { bets }
  }
}
