import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { ATOMIC_ROULETTE_BET_TYPES } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Service: GetMyBetsService
 * ---------------------------------------------
 * Returns all bets of the authenticated user:
 *  - Casino Bets (Grouped by round logic)
 *  - Blackjack
 *  - Dice
 *  - Roulette
 *  - Crash
 *  - Atomic Roulette
 *  - Bet Behind (viewer bets placed via streamer bet-behind system)
 *
 * Casino logic:
 *  A roundId may contain:
 *    - DEBIT transaction (bet placed)
 *    - CREDIT transaction (win payout)
 *
 *  We calculate:
 *    betAmount      = total debit
 *    winningAmount  = max(0, totalCredit - totalDebit)
 *
 */
export default class GetMyBetsService extends ServiceBase {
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
        CasinoGame: CasinoGameModel,
        BetBehindBet: BetBehindBetModel,
        BetBehindRound: BetBehindRoundModel,
        BetBehindSession: BetBehindSessionModel
      },
      auth: { id: userId }
    } = this.context

    const limit = Number(this.args.limit)
    const offset = Number(this.args.offset)

    // ---------------------------------------------------------------------
    // Helper to fetch standard game bets (Blackjack, Dice, Crash, etc.)
    // ---------------------------------------------------------------------
    const fetchStandardBets = async (Model, groupName) => {
      return Model.findAll({
        where: {
          userId,
          result: { [Op.not]: null }
        },
        attributes: [
          'id',
          'userId',
          'createdAt',
          'betAmount',
          'winningAmount',
          'result',
          'currencyId'
        ],
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [
          { model: UserModel, as: 'user', attributes: ['userName'] },
          { model: GameModel, as: 'game', attributes: ['id', 'name'] }
        ],
        group: [`${groupName}.id`, 'user.id', 'game.id']
      })
    }

    // ---------------------------------------------------------------------
    // Fetch all Non-Casino game bets - run all in parallel
    // ---------------------------------------------------------------------
    const [blackJackBets, diceBets, rouletteBets, crashBets, atomicRoulette, casinoTx, betBehindBets] = await Promise.all([
      fetchStandardBets(BlackJackGameBetModel, 'BlackJackGameBet'),
      fetchStandardBets(DiceGameBetModel, 'DiceGameBet'),
      fetchStandardBets(RouletteGameBetModel, 'RouletteGameBet'),
      fetchStandardBets(CrashGameBetModel, 'CrashGameBet'),
      // Atomic Roulette (slightly custom shape)
      AtomicRouletteBetModel.findAll({
        where: {
          userId,
          result: { [Op.not]: null },
          betType: { [Op.ne]: ATOMIC_ROULETTE_BET_TYPES.HOST_BET_CREATOR_MODE }
        },
        attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
        include: [
          { model: UserModel, as: 'user', attributes: ['userName'] },
          { model: GameModel, as: 'game', attributes: ['id', 'name'] }
        ],
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        group: ['AtomicRouletteBet.id', 'user.id', 'game.id']
      }),
      // Casino Transactions - add LIMIT to prevent loading all user transactions
      CasinoTransactionModel.findAll({
        where: { actioneeId: userId },
        attributes: ['id', 'actioneeId', 'transactionType', 'amount', 'currencyId', 'roundId', 'createdAt'],
        order: [['createdAt', 'DESC']],
        limit: limit * 10,
        include: [
          { model: UserModel, as: 'user', attributes: ['userName'] },
          { model: CasinoGameModel, as: 'game', attributes: ['id', ['title', 'name']] }
        ]
      }),
      // Bet Behind - viewer bets placed via streamer bet-behind system
      BetBehindBetModel.findAll({
        where: { userId },
        attributes: ['id', 'userId', 'betAmount', 'winAmount', 'status', 'createdAt'],
        include: [
          { model: UserModel, as: 'user', attributes: ['userName'] },
          { model: BetBehindRoundModel, as: 'round', attributes: ['gameCode'] },
          { model: BetBehindSessionModel, as: 'session', attributes: ['currencyId'] }
        ],
        limit,
        offset,
        order: [['createdAt', 'DESC']]
      })
    ])

    // ---------------------------------------------------------------------
    // 2. Group by roundId
    // ---------------------------------------------------------------------
    const rounds = {}

    casinoTx.forEach(tx => {
      const roundId = tx.roundId || tx.id // fallback if no round id
      if (!rounds[roundId]) {
        rounds[roundId] = {
          debit: 0,
          credit: 0,
          sampleTx: tx // Save to extract metadata later
        }
      }

      if (tx.transactionType === 'debit') {
        rounds[roundId].debit += tx.amount
      } else if (tx.transactionType === 'credit') {
        rounds[roundId].credit += tx.amount
      }
    })

    // ---------------------------------------------------------------------
    // 3. Convert grouped rounds into final summarized casino bet objects
    // ---------------------------------------------------------------------
    const casinoResults = Object.values(rounds).map(r => {
      const winningAmount = r.credit - r.debit > 0 ? r.credit : 0
      return {
        id: r.sampleTx.id,
        userId,
        createdAt: r.sampleTx.createdAt,
        betAmount: r.debit,
        winningAmount: r.credit,
        result: winningAmount > 0 ? 'WIN' : 'LOSS',
        currencyId: r.sampleTx.currencyId,
        game: r.sampleTx.game,
        user: r.sampleTx.user
      }
    })

    // ---------------------------------------------------------------------
    // 4. Normalize bet-behind bets and resolve game names from gameCode
    // ---------------------------------------------------------------------
    const betBehindGameCodes = [...new Set(betBehindBets.map(b => b.round?.gameCode).filter(Boolean))]
    let gameCodeMap = {}
    if (betBehindGameCodes.length > 0) {
      const casinoGames = await CasinoGameModel.findAll({
        where: { gameCode: { [Op.in]: betBehindGameCodes } },
        attributes: ['id', 'gameCode', 'title']
      })
      casinoGames.forEach(g => { gameCodeMap[g.gameCode] = { id: g.id, name: g.title } })
    }

    const statusToResult = { won: 'WIN', lost: 'LOSS', pending: 'PENDING', refunded: 'REFUNDED' }

    const betBehindResults = betBehindBets.map(bet => {
      const gameInfo = gameCodeMap[bet.round?.gameCode] || { id: null, name: 'Bet Behind' }
      return {
        id: bet.id,
        userId,
        createdAt: bet.createdAt,
        betAmount: parseFloat(bet.betAmount),
        winningAmount: bet.status === 'won' ? parseFloat(bet.winAmount || 0) : 0,
        result: statusToResult[bet.status] || bet.status,
        currencyId: bet.session?.currencyId,
        game: gameInfo,
        user: bet.user,
        isBetBehind: true
      }
    })

    // ---------------------------------------------------------------------
    // Merge all results
    // ---------------------------------------------------------------------
    const all = [
      ...blackJackBets,
      ...diceBets,
      ...rouletteBets,
      ...crashBets,
      ...atomicRoulette,
      ...casinoResults,
      ...betBehindResults
    ]

    // Sort final combined list
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    // Final Pagination Slice
    const bets = all.slice(0, limit)

    return { bets }
  }
}
