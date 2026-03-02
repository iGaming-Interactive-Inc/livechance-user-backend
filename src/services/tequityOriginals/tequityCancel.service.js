import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import jwt from 'jsonwebtoken'
import axios from 'axios'
import config from '../../configs/app.config'
import { plus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { getCurrencyViaTequityMapping, getTequityUserNativeId } from '../../utils/tequity.utils'

/**
 * Tequity Originals Cancel Service
 *
 * Handles /cancel endpoint
 * Returns once-withdrawn money to an original account
 *
 * IMPORTANT:
 * - Deposits MUST NOT be cancelled
 * - If transaction already cancelled, return current balance without modification
 * - If transaction doesn't exist, return current balance (treat as success)
 * - Cannot create new transactions with cancelled transactionId
 * - Cancels a transaction, not a round
 *
 * Request Body:
 * - nativeId: Wallet's player ID (string, required)
 * - playerId: Adapter's player ID (string, optional)
 * - transactionId: Transaction ID to cancel (string, required)
 * - roundId: Round ID (string, required)
 *
 * Response:
 * - balance: Current player balance
 */

const schema = {
  type: 'object',
  properties: {
    nativeId: { type: 'string' },
    playerId: { type: 'string' },
    transactionId: { type: 'string' },
    roundId: { type: 'string' }
  },
  required: ['nativeId', 'transactionId', 'roundId']
}

const constraints = ajv.compile(schema)

export default class TequityCancelService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('----- TequityCancelService START -----')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoTransaction: CasinoTransactionModel
      },
      sequelizeTransaction,
      authToken
    } = this.context

    const {
      nativeId,
      playerId,
      transactionId,
      roundId
    } = this.args

    try {
      // Validate authorization token
      if (!authToken) {
        console.error('Missing authorization token')
        return this.addError('TequityPlayerUnauthorized', 'Missing authorization token')
      }

      // Decode and verify JWT token
      let decodedToken
      try {
        decodedToken = jwt.verify(authToken, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        return this.addError('TequitySessionExpired', 'Invalid or expired session')
      }

      const { id: userId } = decodedToken

      // Find user and validate
      const user = await UserModel.findOne({
        where: {
          id: userId,
          active: true
        },
        include: [{
          model: WalletModel,
          where: { primary: true },
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            as: 'currency'
          }]
        }],
        transaction: sequelizeTransaction
      })

      if (!user) {
        console.error('User not found or inactive:', userId)
        return this.addError('TequityPlayerNotFound', 'User not found or inactive')
      }

      const userWallet = user.wallets?.[0]

      if (!userWallet) {
        console.error('User wallet not found for user:', userId)
        return this.addError('TequityPlayerNotFound', 'User wallet not found')
      }

      const currency = userWallet.currency?.code || 'SC'

      if (nativeId !== getTequityUserNativeId(userId, currency)) {
        console.error('Native ID mismatch:', nativeId, 'vs', userId)
        return this.addError('TequityPlayerUnauthorized', 'Native ID mismatch')
      }

      // Find the original transaction to cancel
      const originalTransaction = await CasinoTransactionModel.findOne({
        where: { transactionId: transactionId },
        transaction: sequelizeTransaction
      })

      // If transaction doesn't exist, return current balance (idempotent success)
      if (!originalTransaction) {
        console.log('Transaction not found (treating as already cancelled):', transactionId)
        return {
          balance: parseFloat(userWallet.amount || 0)
        }
      }

      // Check if transaction is a deposit - deposits MUST NOT be cancelled
      if (originalTransaction.transactionType === 'credit' || originalTransaction.actionType === 'CREDIT') {
        console.error('Cannot cancel deposit transaction:', transactionId)
        return this.addError('TequityCannotCancelDeposit', 'Deposits cannot be cancelled')
      }

      // Check if already cancelled
      if (originalTransaction.refunded) {
        console.log('Transaction already cancelled (idempotent):', transactionId)
        return {
          balance: parseFloat(userWallet.amount || 0)
        }
      }

      // Refund the amount to user's wallet
      const refundAmount = parseFloat(originalTransaction.amount)
      const newBalance = plus(userWallet.amount, refundAmount)

      await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

      // Reverse wallet source balance updates (add back the bet amount)
      const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
      await UpdateWalletSourceBalancesService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        changeAmount: refundAmount,
        changeType: 'win' // Adding back, so use 'win' type
      }, this.context)

      // Reverse wagering progress (subtract from completed playthrough)
      const ReverseWageringService = (await import('../wagering/reverseWagering.service.js')).default
      await ReverseWageringService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        betAmount: refundAmount
      }, this.context).catch(err => {
        console.error('Failed to reverse wagering (non-critical):', err.message)
        // Don't fail the cancellation if wagering reversal fails
      })

      // Mark original transaction as refunded
      await originalTransaction.update(
        {
          refunded: true,
          extraData: {
            ...originalTransaction.extraData,
            cancelledAt: new Date().toISOString(),
            cancelReason: 'Tequity cancel request'
          }
        },
        { transaction: sequelizeTransaction }
      )

      // Create refund transaction record
      const refundTransactionData = {
        actioneeId: user.id,
        actioneeType: 'USER',
        currencyId: userWallet.currency.id,
        gameId: originalTransaction.gameId,
        transactionId: `${transactionId}_cancel`,
        currencyCode: currency,
        roundId: roundId || originalTransaction.roundId,
        roundClosed: false,
        bonus: originalTransaction.bonus || false,
        providerExtraData: originalTransaction.providerExtraData || { provider: 'tequity' },
        transactionType: 'refund',
        extraData: {
          originalTransactionId: transactionId,
          cancelledTransaction: true,
          refundReason: 'Tequity cancel request'
        },
        amount: refundAmount,
        actionType: 'CREDIT'
      }

      await CasinoTransactionModel.create(refundTransactionData, {
        transaction: sequelizeTransaction
      })

      // Emit socket event for wallet update
      if (WalletEmitter) {
        WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      }

      console.log('Cancel processed successfully:', transactionId)
      console.log('Refunded amount:', refundAmount)
      console.log('New balance:', newBalance)

      // This code here is responsible to reverse XP for cancelled transactions
      // -------------------- XP REVERSAL SECTION --------------------
      try {
        // XP Reversal Inputs - send negative XP to reverse the original XP gain
        const xpPayload = {
          userId,
          betId: originalTransaction ? originalTransaction.id : transactionId,
          game: `Tequity_Cancel_${originalTransaction.gameId || 'Unknown'}`,
          blueChipsPlayed: 0,
          liveCashPlayed: 0,
          totalXpEarned: 0
        }

        /**
         * Currency mapping for Tequity games:
         * SC → LiveCash (Sweep Coins)
         * GC → BlueChips (Gold Coins)
         *
         * XP Rules (from your leveling system doc):
         *  - 1 XP per 100,000 BlueChips played
         *  - 10 XP per 1 LiveCash played
         *
         * For cancellation, we send NEGATIVE XP to reverse the original gain
         */
        const xpCurrency = getCurrencyViaTequityMapping[currency.toLowerCase()] || currency.toLowerCase()
        if (xpCurrency === 'sc') {
          // LiveCash - reverse XP
          xpPayload.liveCashPlayed = -refundAmount
          xpPayload.totalXpEarned = -refundAmount * 10
        } else if (xpCurrency === 'gc') {
          // BlueChips - reverse XP
          xpPayload.blueChipsPlayed = -refundAmount
          xpPayload.totalXpEarned = -refundAmount / 100000
        }

        // Fire-and-forget: don't await XP call to avoid blocking the transaction
        axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
          timeout: 5000
        }).catch(xpError => {
          console.error('Failed to reverse XP for cancelled transaction:', xpError.message)
        })
      } catch (xpError) {
        console.error('Failed to reverse XP for cancelled transaction:', xpError.message)
      }

      // End of XP reversal code

      // Prepare response
      const response = {
        balance: parseFloat(newBalance || 0)
      }

      console.log('----- TequityCancelService END -----')

      return response
    } catch (error) {
      console.error('Error in TequityCancelService:', error)

      if (error.name === 'JsonWebTokenError') {
        return this.addError('TequitySessionExpired', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        return this.addError('TequitySessionExpired', 'Session token expired')
      } else {
        return this.addError('TequityUnknownError', 'Internal server error occurred')
      }
    }
  }
}
