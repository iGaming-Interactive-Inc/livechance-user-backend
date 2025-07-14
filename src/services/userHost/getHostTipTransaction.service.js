import _ from 'lodash'
import { Op } from 'sequelize'
import moment from 'moment'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { USER_TYPES } from '../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    status: { type: 'string' },
    transactionType: { type: 'string' },
    sortingBy: { type: 'string', default: 'createdAt' },
    sortingOrder: { type: 'string', default: 'ASC' },
    startDate: { type: 'string' },
    endDate: { type: 'string' },
    transactionId: { type: 'string' },
    meetingId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class GetUserHostTipTransactionService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('GetUserHostTipTransactionService---')
    const {
      dbModels: {
        Transaction: TransactionModel,
        User: UserModel
      },
      auth: { id: userId }
      // sequelizeTransaction
    } = this.context

    const { limit, offset, status, transactionType, sortingBy, sortingOrder, startDate, endDate, transactionId, meetingId } = this.args
    try {
      const whereCondition = {
        status,
        transactionType,
        actioneeId: userId,
        actioneeType: USER_TYPES.USER,
        ...((transactionId)
          ? { transactionId: { [Op.iLike]: `${transactionId}%` } }
          : {}),
        ...((startDate && endDate)
          ? { createdAt: { [Op.between]: [moment(startDate).startOf('day'), moment(endDate).endOf('day')] } }
          : {}),
        meetingId
      }

      const filterTransactions = _.omitBy(whereCondition, _.isNil)
      console.log(filterTransactions, 'filter--')
      const allTransactions = await TransactionModel.findAndCountAll({
        where: filterTransactions,
        offset,
        limit,
        include: [
          {
            model: UserModel,
            as: 'user',
            required: false,
            where: {
              deletedAt: null,
              userType: USER_TYPES.USER
            }
          }
        ],
        order: [
          [sortingBy || 'createdAt', sortingOrder || 'DESC']
        ]
      })
      console.log(allTransactions, 'allTransactions--')
      return {
        count: allTransactions.count,
        rows: allTransactions.rows.map(transaction => transaction?.toJSON()) || []
      }
    } catch (e) {
      console.log(e, 'err--')
      console.log(e)
    }
  }
}
