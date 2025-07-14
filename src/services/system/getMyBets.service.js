import ajv from '../../libs/ajv'
import { Op } from 'sequelize'
import ServiceBase from '../../libs/serviceBase'
import { USER_TYPES } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to show custom game authenticated user transactions
 * @export
 * @class GetMyBetsService
 * @extends {ServiceBase}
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
        AtomicRouletteBet: AtomicRouletteBetModel

      },
      auth: {
        id: userId
      }
    } = this.context

    const dbQuery = {
      where: {
        userId,
        result: { [Op.not]: null }
      },
      attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      limit: this.args.limit,
      offset: this.args.offset,
      order: [['createdAt', 'DESC']],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ]
    }

    dbQuery.group = ['BlackJackGameBet.id', 'user.id', 'game.id']
    const blackJackBets = await BlackJackGameBetModel.findAll(dbQuery)

    dbQuery.group = ['DiceGameBet.id', 'user.id', 'game.id']
    const DiceGameBets = await DiceGameBetModel.findAll(dbQuery)

    dbQuery.group = ['RouletteGameBet.id', 'user.id', 'game.id']
    const RouletteGameBets = await RouletteGameBetModel.findAll(dbQuery)

    dbQuery.group = ['CrashGameBet.id', 'user.id', 'game.id']
    const CrashGameBets = await CrashGameBetModel.findAll(dbQuery)

    // AtomicRoulette Bets
    const AtomicRouletteBetsDetails = await AtomicRouletteBetModel.findAll({
      ...dbQuery,
      where: {
        actioneeId: userId,
        result: { [Op.not]: null },
        actioneeType: USER_TYPES.USER
      },
      attributes: ['id', 'actioneeId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId'],
      include: [
        { model: UserModel, as: 'user', attributes: ['userName'] },
        { model: GameModel, attributes: ['id', 'name'], as: 'game' }
      ],
      group: ['AtomicRouletteBet.id', 'user.id', 'game.id']
    })
    const AtomicRouletteBets = AtomicRouletteBetsDetails.map((bet) => ({
      ...bet.get(),
      userId: bet.actioneeId,
      actioneeId: undefined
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
