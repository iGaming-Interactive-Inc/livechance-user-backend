import { Op, col, fn, literal } from 'sequelize'
import { TRANSACTION_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

/**
 * Fetch referral commission summary for the authenticated user.
 *
 * Pure Sequelize version — no raw SQL.
 *
 * STEPS:
 * 1. Get user from auth → extract userName
 * 2. Find all users whose referrerCode = current user's userName
 * 3. Query PaymentTransaction using Sequelize:
 *      - transactionType = REFERRAL_COMMISSION
 *      - isSuccess = true
 *      - JSONB: moreDetails.referredUserId IN (<ids>)
 * 4. Aggregate referral commission per referred user using Sequelize.fn + group
 * 5. Merge results and return clean response
 */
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
     * 1. Get authenticated user
     * ------------------------------------------------------------ */
    const authUserId = this.context.auth.id

    const currentUser = await UserModel.findOne({
      where: { id: authUserId },
      attributes: ['id', 'userName'],
      transaction: sequelizeTransaction
    })

    if (!currentUser) throw new Error('User not found')

    /** ------------------------------------------------------------
     * 2. Get referred users (referrerCode = current user's userName)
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
     * 3. Aggregate commissions using pure Sequelize
     * ------------------------------------------------------------ */
    const commissionRows = await PaymentTransactionModel.findAll({
      where: {
        transactionType: TRANSACTION_TYPES.REFERRAL_COMMISSION,
        isSuccess: true,
        // JSONB filter (Sequelize v6+ supports postgres jsonb path)
        moreDetails: {
          referredUserId: { [Op.in]: referredUserIds }
        }
      },
      attributes: [
        [
          // Extract JSONB->>'referredUserId' and cast to text
          literal("(more_details->>'referredUserId')"),
          'referredUserId'
        ],
        [
          fn('SUM', col('amount')),
          'commissionTotal'
        ],
        [
          fn('COUNT', col('id')),
          'transactionsCount'
        ]
      ],
      group: [literal("(more_details->>'referredUserId')")],
      transaction: sequelizeTransaction,
      raw: true
    })

    /** ------------------------------------------------------------
     * 4. Convert aggregated rows to a lookup map
     * ------------------------------------------------------------ */
    const aggregateMap = {}
    for (const row of commissionRows) {
      aggregateMap[String(row.referredUserId)] = {
        commissionTotal: Number(row.commissionTotal || 0),
        transactionsCount: Number(row.transactionsCount || 0)
      }
    }

    /** ------------------------------------------------------------
     * 5. Merge referred users with stats
     * ------------------------------------------------------------ */
    const referredUsersWithTotals = referredUsers.map(u => {
      const stats = aggregateMap[String(u.id)] || {
        commissionTotal: 0,
        transactionsCount: 0
      }

      return {
        id: u.id,
        userName: u.userName,
        commissionTotal: stats.commissionTotal,
        transactionsCount: stats.transactionsCount
      }
    })

    /** ------------------------------------------------------------
     * 6. Calculate total commission
     * ------------------------------------------------------------ */
    const totalReferralCommission = referredUsersWithTotals.reduce(
      (sum, u) => sum + u.commissionTotal,
      0
    )

    /** ------------------------------------------------------------
     * 7. Final structured response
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
