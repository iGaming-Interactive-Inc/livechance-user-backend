import ajv from '../../libs/ajv'
import { Sequelize } from 'sequelize'
import ServiceBase from '../../libs/serviceBase'
import { BET_RESULT, TOP_BET_TYPE } from '../../libs/constants'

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
 * Provides service to show custom game high roller transactions
 * @export
 * @class GetHighRollerBetsService
 * @extends {ServiceBase}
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
        BlackJackGameBet: BlackJackGameBetModel
      }
    } = this.context

    let orderBy = []

    if (TOP_BET_TYPE.HUGE_WIN === this.args.type) {
      orderBy = ['winningAmount', 'DESC']
    } else {
      orderBy = [Sequelize.literal('profit'), 'DESC']
    }
    const dbQuery = {
      where: {
        result: BET_RESULT.WON
      },
      attributes: ['id', 'userId', 'createdAt', 'betAmount', 'winningAmount', 'result', 'currencyId', [Sequelize.literal(`(
        sum(coalesce("winning_amount", 0)) -  sum(coalesce("bet_amount", 0))
      )`),
      'profit']],
      limit: this.args.limit,
      offset: this.args.offset,
      order: [orderBy],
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

    const data = [
      ...blackJackBets.map(blackJackBet => blackJackBet?.toJSON()),
      ...DiceGameBets.map(DiceGameBet => DiceGameBet?.toJSON()),
      ...RouletteGameBets.map(RouletteGameBet => RouletteGameBet?.toJSON()),
      ...CrashGameBets.map(CrashGameBet => CrashGameBet?.toJSON())
    ] || []

    if (TOP_BET_TYPE.HUGE_WIN === this.args.type) {
      data.sort((a, b) => parseFloat(b.winningAmount) - parseFloat(a.winningAmount))
    } else {
      data.sort((a, b) => parseFloat(b.profit) - parseFloat(a.profit))
    }

    const bets = data.slice(0, this.args.limit)
    return { bets }
  }
}
