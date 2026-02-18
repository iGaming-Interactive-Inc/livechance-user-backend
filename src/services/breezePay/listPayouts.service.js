import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { PAYMENT_GATEWAY, TRANSACTION_TYPES } from '../../libs/constants'
import { Op } from 'sequelize'

const schema = {
  type: 'object',
  properties: {
    status: { type: 'string' },
    limit: { type: 'number' },
    offset: { type: 'number' }
  }
}

const constraints = ajv.compile(schema)

export default class ListPayoutsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        dbModels: {
          PaymentTransaction: PaymentTransactionModel,
          User: UserModel
        },
        sequelizeTransaction
      } = this.context

      const { status, limit = 20, offset = 0 } = this.args

      const where = {
        paymentGateway: PAYMENT_GATEWAY.BREEZE_CASH,
        transactionType: TRANSACTION_TYPES.REDEMPTION
      }

      if (status) {
        where.status = status
      }

      const { count, rows } = await PaymentTransactionModel.findAndCountAll({
        where,
        include: [{
          model: UserModel,
          attributes: ['id', 'userName', 'email', 'firstName', 'lastName']
        }],
        order: [['createdAt', 'DESC']],
        limit: Math.min(+limit || 20, 100),
        offset: +offset || 0,
        transaction: sequelizeTransaction
      })

      return {
        count,
        rows: rows.map(row => ({
          id: row.id,
          transactionId: row.transactionId,
          paymentGatewayTxnId: row.paymentGatewayTxnId,
          amount: row.amount,
          currency: row.currency,
          status: row.status,
          comments: row.comments,
          moreDetails: row.moreDetails,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          user: row.User ? {
            id: row.User.id,
            userName: row.User.userName,
            email: row.User.email,
            firstName: row.User.firstName,
            lastName: row.User.lastName
          } : null
        }))
      }
    } catch (error) {
      console.error('List payouts error:', error.message)
      return this.addError('SomethingWentWrongErrorType',
        `Failed to list payouts: ${error.message}`)
    }
  }
}
