// ---------- GetLeaderboardByGameService ----------
import ajv from '../../libs/ajv'
import { BET_RESULT, DEFAULT_GAME_ID } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    gameId: { type: 'integer' }, 
    limit: { type: 'string', default: '15' }
  },
  // required: ['gameId']
}

const constraints = ajv.compile(schema)

export default class GetLeaderboardByGameService extends ServiceBase {
  get constraints() {
    return constraints
  }

  async run() {
    const {
      dbModels: {
        Game: GameModel,
        User: UserModel,
        DiceGameBet: DiceGameBetModel,
        CrashGameBet: CrashGameBetModel,
        RouletteGameBet: RouletteGameBetModel,
        BlackJackGameBet: BlackJackGameBetModel,
        AtomicRouletteBet: AtomicRouletteBetModel
      }
    } = this.context

    const {gameId} = this.args
   // const limit = parseInt(this.args.limit, 10) || 15

    // Map of all game models
    const betModels = {
      [DEFAULT_GAME_ID.CRASH]: CrashGameBetModel,
      [DEFAULT_GAME_ID.DICE]: DiceGameBetModel,
      [DEFAULT_GAME_ID.BLACKJACK]: BlackJackGameBetModel,
      [DEFAULT_GAME_ID.ROULETTE]: RouletteGameBetModel,
      [DEFAULT_GAME_ID.ATOMIC_ROULETTE]: AtomicRouletteBetModel
    }

    const Model = betModels[gameId]
    if (!Model) {
      return { result: null, successful: false, errors: [`Invalid gameId: ${gameId}`] }
    }

    try {
      const result = { currency1: [], currency2: [] }

      
      const fetchTopBets = async (currencyId) => {
        const bets = await Model.findAll({
          where: { result: BET_RESULT.WON, currencyId },
          attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'currencyId'],
          order: [['createdAt', 'DESC']],
          limit: 50,
          include: [  
            { model: UserModel, as: 'user', attributes: ['userName'] },
            { model: GameModel, as: 'game', attributes: ['id', 'name'] }
          ]
        })

        return bets.map(bet => ({
          id: bet.id,
          userId: bet.userId,
          userName: bet.user?.userName,
          gameId: bet.game?.id,
          gameName: bet.game?.name,
          betAmount: bet.betAmount,
          winningAmount: bet.winningAmount,
          createdAt: bet.createdAt,
          currencyId: bet.currencyId
        }))
      }

      // Fetch top bets for each currency separately
      result.currency1 = await fetchTopBets(1)
      result.currency2 = await fetchTopBets(2)

      return { result, successful: true, errors: [] }
    } catch (err) {
      return { result: null, successful: false, errors: [err.message] }
    }
  }
}
