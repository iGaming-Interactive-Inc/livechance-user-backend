import { Op } from 'sequelize'
import { sendResponse } from '../../helpers/response.helpers'
import GetStreamerUsdBalanceService from '../../services/streamerWallet/getStreamerUsdBalance.service'
import CreateStreamerUsdWithdrawalService from '../../services/streamerWallet/createStreamerUsdWithdrawal.service'

export default class StreamerWalletController {
  static async getBalance (req, res, next) {
    try {
      const { result, successful, errors } = await GetStreamerUsdBalanceService.execute({}, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async withdraw (req, res, next) {
    try {
      const { result, successful, errors } = await CreateStreamerUsdWithdrawalService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getTransactions (req, res, next) {
    try {
      const { PaymentTransaction: PaymentTransactionModel } = req.context.dbModels
      const userId = req.context.auth.id
      const { limit = 10, offset = 0 } = req.query

      const transactions = await PaymentTransactionModel.findAndCountAll({
        where: {
          actioneeId: userId,
          currencyId: 3,
          transactionType: {
            [Op.in]: ['host_compensation', 'streamer_referral_commission', 'redemption']
          }
        },
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['updatedAt', 'DESC']]
      })

      const result = {
        count: transactions.count,
        rows: transactions.rows.map(t => t.toJSON())
      }

      sendResponse({ req, res, next }, { result, successful: true, serviceErrors: {} })
    } catch (error) {
      next(error)
    }
  }
}
