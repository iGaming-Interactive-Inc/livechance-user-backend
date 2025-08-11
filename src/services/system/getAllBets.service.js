import ajv from '../../libs/ajv'
import { BET_RESULT, USER_TYPES } from '../../libs/constants'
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
 * Provides service to show custom game all transactions
 * @export
 * @class GetAllBetsService
 * @extends {ServiceBase}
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
        AtomicRouletteBet: AtomicRouletteBetModel
      }
    } = this.context

    console.log('=-=======AtomicRouletteBet======AtomicRouletteBetModel', AtomicRouletteBetModel)
    const baseDbQuery = {
      where: {
        result: BET_RESULT.WON

      },
      attributes: ['id', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      limit: this.args.limit,
      offset: this.args.offset,
      order: [['createdAt', 'DESC']],
      include: [
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    }

    // Fetch bets for other models
    baseDbQuery.group = ['BlackJackGameBet.id', 'user.id', 'game.id']
    const blackJackBets = await BlackJackGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['DiceGameBet.id', 'user.id', 'game.id']
    const DiceGameBets = await DiceGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['RouletteGameBet.id', 'user.id', 'game.id']
    const RouletteGameBets = await RouletteGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    baseDbQuery.group = ['CrashGameBet.id', 'user.id', 'game.id']
    const CrashGameBets = await CrashGameBetModel.findAll({
      ...baseDbQuery,
      include: [...baseDbQuery.include, { model: UserModel, as: 'user', attributes: ['userName'] }]
    })

    // AtomicRoulette bets
    const dbQuery = {
      where: {
        result: BET_RESULT.WON,
        // actioneeType: USER_TYPES.USER

      },
      attributes: ['id', 'actioneeId', 'actioneeType', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      limit: this.args.limit,
      offset: this.args.offset,
      order: [['createdAt', 'DESC']],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    }

    const AtomicRouletteBetsDetails = await AtomicRouletteBetModel.findAll({
      ...dbQuery
    })
    const AtomicRouletteBets = AtomicRouletteBetsDetails.map((bet) => ({
      ...bet.get(),
      userId: bet.userId,
      // actioneeId: undefined
    }))

    const data = [
      ...blackJackBets,
      ...DiceGameBets,
      ...RouletteGameBets,
      ...CrashGameBets,
      ...AtomicRouletteBets
    ] || []

    data.sort((a, b) => b.createdAt - a.createdAt)
    const bets = data.slice(0, this.args.limit)

    return { bets }
  }
}
