import ServiceBase from '../../libs/serviceBase'
import { MINIMUM_REDEMPTION_AMOUNT, WALLET_SOURCE_STATUS } from '../../libs/constants'
import { divide, times } from 'number-precision'
import { Op } from 'sequelize'
import { calculateRedeemableBreakdown, getTotalRedeemable, SOURCE_TYPE_TO_COIN_FIELD } from '../../helpers/walletSync.helper'

/**
 * Service to calculate redeemable balance from all wallet sources
 * @export
 * @class CalculateRedeemableBalanceService
 * @extends {ServiceBase}
 */
export default class CalculateRedeemableBalanceService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        WalletSource: WalletSourceModel,
        Wallet: WalletModel,
        Currency: CurrencyModel
      },
      sequelizeTransaction
    } = this.context

    const { userId } = this.args

    // Get user's SC wallet
    const scWallet = await WalletModel.findOne({
      where: { ownerId: userId },
      include: [
        {
          model: CurrencyModel,
          as: 'currency',
          where: { code: 'SC' }
        }
      ],
      transaction: sequelizeTransaction
    })

    if (!scWallet) {
      return {
        isEligible: false,
        totalBalance: 0,
        redeemableBalance: 0,
        lockedBalance: 0,
        minimumRequired: MINIMUM_REDEMPTION_AMOUNT,
        message: 'SC wallet not found',
        breakdown: []
      }
    }

    // Get all active AND completed wallet sources for this user
    // COMPLETED sources are eligible for redemption (playthrough requirement met)
    const walletSources = await WalletSourceModel.findAll({
      where: {
        userId,
        walletId: scWallet.id,
        status: {
          [Op.in]: [WALLET_SOURCE_STATUS.ACTIVE, WALLET_SOURCE_STATUS.COMPLETED]
        }
      },
      transaction: sequelizeTransaction
    })

    // Calculate redeemable breakdown by coin type (psc, wsc, bsc)
    const coinTypeBreakdown = calculateRedeemableBreakdown(walletSources)
    const totalRedeemable = getTotalRedeemable(coinTypeBreakdown)
    const totalLocked = coinTypeBreakdown.psc.locked +
                       coinTypeBreakdown.wsc.locked +
                       coinTypeBreakdown.bsc.locked

    // Detailed breakdown by individual sources
    const sourcesBreakdown = []
    for (const source of walletSources) {
      const progress = source.requiredPlaythrough > 0
        ? divide(source.completedPlaythrough, source.requiredPlaythrough)
        : 0

      let redeemable = 0
      if (source.completedPlaythrough >= source.requiredPlaythrough) {
        redeemable = source.initialAmount
      } else if (source.completedPlaythrough > 0) {
        redeemable = times(source.initialAmount, progress)
      }

      const locked = source.initialAmount - redeemable
      const coinField = SOURCE_TYPE_TO_COIN_FIELD[source.sourceType]

      sourcesBreakdown.push({
        id: source.id,
        sourceType: source.sourceType,
        coinField, // 'psc', 'wsc', or 'bsc'
        initialAmount: source.initialAmount,
        redeemableAmount: redeemable,
        lockedAmount: locked,
        progress: `${Math.round(progress * 100)}%`,
        requiredPlaythrough: source.requiredPlaythrough,
        completedPlaythrough: source.completedPlaythrough,
        turnaroundMultiplier: source.turnaroundMultiplier,
        createdAt: source.createdAt
      })
    }

    const isEligible = totalRedeemable >= MINIMUM_REDEMPTION_AMOUNT

    return {
      isEligible,
      totalBalance: scWallet.amount || 0,
      redeemableBalance: totalRedeemable,
      lockedBalance: totalLocked,
      minimumRequired: MINIMUM_REDEMPTION_AMOUNT,
      message: isEligible
        ? `You can redeem ${totalRedeemable} SC ($${totalRedeemable} USD)`
        : `You need at least ${MINIMUM_REDEMPTION_AMOUNT} SC to redeem. Current redeemable: ${totalRedeemable} SC`,

      // Breakdown by coin type for frontend display
      coinTypes: {
        psc: {
          total: coinTypeBreakdown.psc.total,
          redeemable: coinTypeBreakdown.psc.redeemable,
          locked: coinTypeBreakdown.psc.locked,
          progress: `${coinTypeBreakdown.psc.progress.toFixed(1)}%`,
          label: 'Purchased Sweep Coins'
        },
        wsc: {
          total: coinTypeBreakdown.wsc.total,
          redeemable: coinTypeBreakdown.wsc.redeemable,
          locked: coinTypeBreakdown.wsc.locked,
          progress: `${coinTypeBreakdown.wsc.progress.toFixed(1)}%`,
          label: 'Withdrawable Sweep Coins'
        },
        bsc: {
          total: coinTypeBreakdown.bsc.total,
          redeemable: coinTypeBreakdown.bsc.redeemable,
          locked: coinTypeBreakdown.bsc.locked,
          progress: `${coinTypeBreakdown.bsc.progress.toFixed(1)}%`,
          label: 'Bonus Sweep Coins'
        }
      },

      // Detailed sources breakdown
      sources: sourcesBreakdown
    }
  }
}
