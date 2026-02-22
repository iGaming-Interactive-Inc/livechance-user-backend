import { Op, col, fn, literal } from 'sequelize'
import { TRANSACTION_TYPES, TRANSACTION_STATUS } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

export default class GetReferralCommissionService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        User: UserModel,
        PaymentTransaction: PaymentTransactionModel
      },
      sequelizeTransaction
    } = this.context

    /** ------------------------------------------------------------
     * 1. Auth user
     * ------------------------------------------------------------ */
    const authUserId = this.context.auth.id

    const currentUser = await UserModel.findOne({
      where: { id: authUserId },
      attributes: ['id', 'userName'],
      transaction: sequelizeTransaction
    })

    if (!currentUser) throw new Error('User not found')

    /** ------------------------------------------------------------
     * 2. Find referred users
     * ------------------------------------------------------------ */
    const referredUsers = await UserModel.findAll({
      where: { referrerCode: currentUser.userName },
      attributes: ['id', 'userName'],
      transaction: sequelizeTransaction
    })

    if (referredUsers.length === 0) {
      return {
        userId: currentUser.id,
        userName: currentUser.userName,
        summary: { totalReferralCommission: 0 },
        referredUsers: []
      }
    }

    const referredUserIds = referredUsers.map(u => `${u.id}`)

    /** ------------------------------------------------------------
     * 3. Run aggregations in parallel (optimized)
     * ------------------------------------------------------------ */

    const [
      commissionRows,
      purchaseRows
    ] = await Promise.all([

      /** 3A. Referral commission aggregation */
      PaymentTransactionModel.findAll({
        where: {
          transactionType: TRANSACTION_TYPES.REFERRAL_COMMISSION,
          isSuccess: true,
          moreDetails: {
            referredUserId: { [Op.in]: referredUserIds }
          }
        },
        attributes: [
          [literal("(more_details->>'referredUserId')"), 'referredUserId'],
          [fn('SUM', col('amount')), 'commissionTotal'],
          [fn('COUNT', col('id')), 'transactionsCount']
        ],
        group: [literal("(more_details->>'referredUserId')")],
        transaction: sequelizeTransaction,
        raw: true
      }),

      /** 3B. Deposit purchase aggregation */
      PaymentTransactionModel.findAll({
        where: {
          actioneeId: { [Op.in]: referredUserIds },
          status: TRANSACTION_STATUS.PAID,
          transactionType: TRANSACTION_TYPES.DEPOSIT,
          receivedCurrency: 'SC'
        },
        attributes: [
          ['actionee_id', 'actioneeId'],
          [fn('SUM', col('charged_amount')), 'totalPurchase']
        ],
        group: ['PaymentTransaction.actionee_id'],
        transaction: sequelizeTransaction,
        raw: true
      })
    ])

    /** ------------------------------------------------------------
     * 4. Convert referral commission rows → map
     * ------------------------------------------------------------ */
    const commissionMap = {}
    for (const row of commissionRows) {
      commissionMap[String(row.referredUserId)] = {
        commissionTotal: Number(row.commissionTotal || 0),
        transactionsCount: Number(row.transactionsCount || 0)
      }
    }

    /** ------------------------------------------------------------
     * 5. Convert purchase rows → map
     * ------------------------------------------------------------ */
    const purchaseMap = {}
    for (const row of purchaseRows) {
      purchaseMap[String(row.actioneeId)] = Number(row.totalPurchase || 0)
    }

    /** ------------------------------------------------------------
     * 6. Merge results into final response per user
     * ------------------------------------------------------------ */
    const referredUsersWithTotals = referredUsers.map(u => {
      const id = String(u.id)

      return {
        id: u.id,
        userName: u.userName,
        commissionTotal: commissionMap[id]?.commissionTotal || 0,
        transactionsCount: commissionMap[id]?.transactionsCount || 0,
        totalPurchase: purchaseMap[id] || 0 // <-- NEW FIELD
      }
    })

    /** ------------------------------------------------------------
     * 7. Sum total referral commission
     * ------------------------------------------------------------ */
    const totalReferralCommission = referredUsersWithTotals.reduce(
      (sum, u) => sum + u.commissionTotal,
      0
    )

    /** ------------------------------------------------------------
     * 8. Final response
     * ------------------------------------------------------------ */
    return {
      userId: currentUser.id,
      userName: currentUser.userName,
      summary: {
        totalReferralCommission: Number(totalReferralCommission)
      },
      referredUsers: referredUsersWithTotals
    }
  }
}
