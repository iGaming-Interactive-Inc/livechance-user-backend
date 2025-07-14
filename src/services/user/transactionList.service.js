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
export default class TransactionList extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        PaymentTransaction: PaymentTransactionModel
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

    const filterCategory = _.omitBy(whereCondition, _.isNil)

    const transactions = await PaymentTransactionModel.findAndCountAll({
      where: filterCategory,
      limit,
      offset,
      order: [['updatedAt', 'DESC']]
    })

    return {
      count: transactions.count,
      rows: transactions.rows.map(transaction => transaction?.toJSON()) || []
    }
  }
}
