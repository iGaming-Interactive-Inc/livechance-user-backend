import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import _ from 'lodash'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    transactionType: { type: 'string' },
    paymentGateway: { type: 'string' },
    status: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides the list of all the transaction
 * @class TransactionList
 * @extends {ServiceBase}
 */
export default class CasinoTransactionList extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        // PaymentTransaction: PaymentTransactionModel,
        CasinoTransaction: CasinoTransactionModel
      },
      auth: { id: userId }
    } = this.context
    const { limit, offset, transactionType, paymentGateway, status } = this.args

    const whereCondition = {
      paymentGateway,
      actioneeId: userId,
      transactionType,
      status
    }
    console.log(whereCondition, '----------------whereCondition----------')

    const filterCategory = _.omitBy(whereCondition, _.isNil)
    console.log(filterCategory, '----------------filterCategory----------')

    const transactions = await CasinoTransactionModel.findAndCountAll({
      where: filterCategory,
      limit,
      offset,
      order: [['updatedAt', 'DESC']]
    })
    console.log(transactions, '----------------transactions----------')

    return {
      count: transactions.count,
      rows: transactions.rows.map(transaction => transaction?.toJSON()) || []
    }
  }
}
