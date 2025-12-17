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
        CasinoGame: CasinoGameModel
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
    // Fetch all Non-Casino game bets
    // ---------------------------------------------------------------------
    const blackJackBets = await fetchStandardBets(BlackJackGameBetModel, 'BlackJackGameBet')
    const diceBets = await fetchStandardBets(DiceGameBetModel, 'DiceGameBet')
    const rouletteBets = await fetchStandardBets(RouletteGameBetModel, 'RouletteGameBet')
    const crashBets = await fetchStandardBets(CrashGameBetModel, 'CrashGameBet')

    // ---------------------------------------------------------------------
    // Atomic Roulette (slightly custom shape)
    // ---------------------------------------------------------------------
    const atomicRoulette = await AtomicRouletteBetModel.findAll({
      where: {
        userId,
        result: { [Op.not]: null },
        betType: { [Op.ne]: ATOMIC_ROULETTE_BET_TYPES.HOST_BET_CREATOR_MODE }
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
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, as: 'game', attributes: ['id', 'name'] }
      ],
      group: ['AtomicRouletteBet.id', 'user.id', 'game.id']
    })

    // ---------------------------------------------------------------------
    // CASINO TRANSACTION LOGIC
    // ---------------------------------------------------------------------
    // 1. Fetch raw casino transactions for user
    // ---------------------------------------------------------------------
    const casinoTx = await CasinoTransactionModel.findAll({
      where: { actioneeId: userId },
      order: [['createdAt', 'DESC']],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        {
          model: CasinoGameModel,
          as: 'game',
          attributes: [
            'id',
            ['title', 'name'] // alias title → name
          ]
        }
      ]
    })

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
        winningAmount,
        result: winningAmount > 0 ? 'WIN' : 'LOSS',
        currencyId: r.sampleTx.currencyId,
        game: r.sampleTx.game,
        user: r.sampleTx.user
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
      ...casinoResults
    ]

    // Sort final combined list
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    // Final Pagination Slice
    const bets = all.slice(0, limit)

    return { bets }
  }
}
