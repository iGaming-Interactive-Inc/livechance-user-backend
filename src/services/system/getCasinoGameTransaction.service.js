import ajv from '../../libs/ajv'
import sequelize from 'sequelize'
import ServiceBase from '../../libs/serviceBase'
import { USER_TYPES } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to show all casino transactions
 * @export
 * @class GetAllCasinoTransactionsService
 * @extends {ServiceBase}
 */
export default class GetAllCasinoTransactionsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        CasinoTransaction: CasinoTransactionModel,
        CasinoGame: CasinoGameModel,
        User: UserModel
      }
    } = this.context

    const { limit, offset, userId } = this.args

    let query = {}

    if (userId) {
      query = { ...query, actioneeId: userId, actioneeType: USER_TYPES.USER }
    }

    const transactionsDetails = await CasinoTransactionModel.findAll({
      where: query,
      attributes: ['eventId', 'gameId',
        [sequelize.literal('sum(case when transaction_type = \'credit\' then amount else 0 end)'), 'win'],
        [sequelize.literal('sum(case when transaction_type = \'debit\' then amount else 0 end)'), 'bet'],
        [sequelize.literal('max(CASE WHEN transaction_type = \'debit\' THEN "CasinoTransaction"."created_at" END)'), 'debitCreatedAt']
      ],
      include: [
        { model: CasinoGameModel, attributes: ['gameName'], as: 'game' },
        { model: UserModel, attributes: ['userName'], as: 'user' }
      ],
      limit,
      offset,
      order: [
        [sequelize.literal('max(CASE WHEN transaction_type = \'debit\' THEN "CasinoTransaction"."created_at" END)'), 'DESC']
      ],
      group: ['eventId', 'gameId', 'game.id', 'user.id']
    })

    return { count: transactionsDetails.length, rows: transactionsDetails }
  }
}
