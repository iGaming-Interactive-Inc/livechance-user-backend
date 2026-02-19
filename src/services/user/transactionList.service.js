import _ from 'lodash'
import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { TRANSACTION_TYPES } from '../../libs/constants'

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
    const { limit, offset, transactionType, paymentGateway, status, paymentGatewayTxnId } = this.args
    let whereCondition = {
      paymentGateway,
      actioneeId: userId,
      transactionType,
      status,
      paymentGatewayTxnId,
      ...(
        transactionType === TRANSACTION_TYPES.DEPOSIT
          ? { receivedCurrency: {
            // * NOTE - *
            // For backward transaction data compatibility on dev server I have putted condition
            // for USD as well, because we have data available there. Otherwise It should only be 'SC'
            // Will put SC only once, we are all Okay with transaction data and resetup dev and stage DB
            [Op.in]: ['SC', null, 'USD']
          } }
          : {}
      )
    }
    if (transactionType === TRANSACTION_TYPES.REFERRAL_COMMISSION) {
      whereCondition.transactionType = {
        [Op.or]: [TRANSACTION_TYPES.REFERRAL_COMMISSION, TRANSACTION_TYPES.STREAMER_REFERRAL_COMMISSION]
      }
    }


    // 🧠 Custom condition:
    // If transactionType is either 'tip_transaction' or 'host_compensation',
    // we include BOTH in the query.
    // if (transactionType === 'tip_transaction' || transactionType === 'host_compensation') {
    //   whereCondition.transactionType = {
    //     [Op.in]: ['tip_transaction', 'host_compensation']
    //   }
    // } else if (transactionType) {
    // whereCondition.transactionType = transactionType
    // }

    if (transactionType === 'deposit' && paymentGatewayTxnId !== null) {
      whereCondition.paymentGateway = 'breezeCash'
    } else {
      // Normal behavior
      whereCondition.paymentGateway = paymentGateway
    }

    const filterCategory = _.omitBy(whereCondition, _.isNil)

    const transactions = await PaymentTransactionModel.findAndCountAll({
      where: filterCategory,
      limit,
      offset,
      order: [['updatedAt', 'DESC']]
    })

    const allRows = transactions.rows.map(transaction => transaction?.toJSON()) || []

    // Filter out abandoned withdrawal transactions (CREATED and early PENDING)
    const filteredRows = allRows.filter(t => {
      if (t.transactionType !== TRANSACTION_TYPES.REDEMPTION) return true
      if (t.status === 'created') return false
      if (t.status === 'pending') {
        const sub = t.moreDetails?.pendingSubStatus
        return sub === 'PENDING_INTERNAL_REVIEW' ||
               sub === 'PENDING_MERCHANT_RELEASE' ||
               t.moreDetails?.balanceDeducted === true
      }
      return true
    })

    return {
      count: filteredRows.length,
      rows: filteredRows
    }
  }
}
