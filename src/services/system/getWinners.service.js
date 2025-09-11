import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import { dateOptionsFilter } from '../../utils/common.utils'
import { Op } from 'sequelize'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    page: { type: 'string' },
    dateOptions: {
      type: ['string', 'null'],
      enum: ['day', 'week', 'month']
    }
  },
  required: ['dateOptions']
}

const constraints = ajv.compile(schema)

export default class GetWinnersService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    let { limit, page, dateOptions } = this.args
    const {
      dbModels: {
        CasinoTransaction: CasinoTransactionModel,
        Transaction: TransactionModel,
        User: UserModel
      }
    } = this.context

    limit = parseInt(limit) || 15
    page = parseInt(page) || 1

    // Prepare query for CasinoTransaction
    let casinoQuery = {
      actionType: TRANSACTION_TYPES.WIN,
      amount: {
        [Op.gt]: 0
      }
    }
    casinoQuery = dateOptionsFilter(casinoQuery, dateOptions)

    // Prepare query for Transaction table
    let transactionQuery = {
      // actioneeType: USER_TYPES.USER,
      amount: {
        [Op.gt]: 0
      }
    }
    transactionQuery = dateOptionsFilter(transactionQuery, dateOptions)

    try {
      const casinoWinners = await CasinoTransactionModel.findAndCountAll({
        where: casinoQuery,
        limit,
        include: [
          {
            model: UserModel,
            as: 'user',
            required: true,
            attributes: ['firstName', 'lastName', 'userName']
          }
        ],
        attributes: ['amount', 'gameId', 'createdAt', 'currencyId'],
        offset: (page - 1) * limit,
        order: [['createdAt', 'DESC']]
      })

      const transactions = await TransactionModel.findAndCountAll({
        where: {
          ...transactionQuery,
          actioneeType: USER_TYPES.USER
        },
        limit,
        attributes: ['id', 'amount', 'status', 'transactionType', 'gameId', 'createdAt', 'currencyId'],
        offset: (page - 1) * limit,
        order: [['createdAt', 'DESC']]
      })

      return {
        casinoWinners,
        transactions
      }
    } catch (error) {
      console.error(error, '=== ERROR IN GetWinnersService ===')
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
