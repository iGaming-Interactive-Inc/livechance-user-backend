import _ from 'lodash'
import { Op } from 'sequelize'
import moment from 'moment'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    status: { type: 'string' },
    transactionType: { type: 'string' },
    sortingBy: { type: 'string', default: 'createdAt' },
    sortingOrder: { type: 'string', default: 'ASC' },
    startDate: { type: 'string', format: 'date-time' },
    endDate: { type: 'string', format: 'date-time' },
    transactionId: { type: 'string' },
    meetingId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class GetHostTipTransactionService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        HostWalletTransaction: HostWalletTransactionModel,
        User: UserModel
      },
      auth: { id: hostId }
      // sequelizeTransaction
    } = this.context

    const { limit, offset, status, transactionType, sortingBy, sortingOrder, startDate, endDate, transactionId, meetingId } = this.args
    try {
      const whereCondition = {
        status,
        transactionType,
        ...((transactionId)
          ? { transactionId: { [Op.iLike]: `${transactionId}%` } }
          : {}),
        ...((startDate && endDate)
          ? { createdAt: { [Op.between]: [moment(startDate).startOf('day'), moment(endDate).endOf('day')] } }
          : {}),
        meetingId,
        hostId
      }

      const filterTransactions = _.omitBy(whereCondition, _.isNil)

      const allTransactions = await HostWalletTransactionModel.findAndCountAll({
        where: filterTransactions,
        offset,
        limit,
        include: [
          {
            model: UserModel,
            attributes: ['id', 'userName'],
            as: 'user'
          }
        ],
        order: [
          [sortingBy || 'createdAt', sortingOrder || 'DESC']
        ]
      })

      return {
        count: allTransactions.count,
        rows: allTransactions.rows.map(transaction => transaction?.toJSON()) || []
      }
    } catch (e) {
      console.log(e)
    }
  }
}
