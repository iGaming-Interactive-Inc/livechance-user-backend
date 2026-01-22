import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { plus, minus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import LiveWinsEmitter from '../../socket-resources/emitters/liveWinBet.emitter'
import axios from 'axios'
import { getCurrencyViaTequityMapping, getTequityUserNativeId } from '../../utils/tequity.utils'
import HandleMultiSourceWageringService from '../wagering/handleMultiSourceWagering.service'

/**
 * Tequity Originals Transaction Service
 *
 * Handles /transaction endpoint
 * Processes withdrawals (bet) and deposits (win) to player's account
 *
 * Request Body:
 * - nativeId: Wallet's player ID (string, required)
 * - playerId: Adapter's player ID (string, optional)
 * - transactionId: Unique transaction ID (string, required)
 * - type: 'withdraw' or 'deposit' (string, required)
 * - provider: Provider's name (string, optional)
 * - amount: Amount in player's currency (number, required)
 * - jackpotAmount: Jackpot contribution or win (number, optional)
 * - game: Game name (string, optional)
 * - roundId: Round ID (string, optional)
 * - roundFinished: Whether round has finished (boolean, optional)
 * - category: Transaction category (string, optional) - normal, side, tip, promo, jackpot
 * - name: Transaction name (string, optional)
 * - campaignType: Promo tool type (string, optional)
 * - campaignId: Campaign ID (string, optional)
 * - campaignData: Additional campaign data (object, optional)
 * - regulatory: Regulatory information (object, optional)
 * - ip: Player's IP address (string, optional)
 * - currency: Player's currency lowercase (string, required)
 *
 * Response:
 * - balance: Current player balance after transaction
 *
 * Idempotent: If transaction with given transactionId already processed,
 * returns current balance without modifying account
 */

const schema = {
  type: 'object',
  properties: {
    nativeId: { type: 'string' },
    playerId: { type: 'string' },
    transactionId: { type: 'string' },
    type: { type: 'string', enum: ['withdraw', 'deposit'] },
    provider: { type: 'string' },
    amount: { type: 'number' },
    jackpotAmount: { type: 'number' },
    game: { type: 'string' },
    roundId: { type: 'string' },
    roundFinished: { type: 'boolean' },
    category: { type: 'string', enum: ['normal', 'side', 'tip', 'promo', 'jackpot'] },
    name: { type: 'string' },
    campaignType: { type: 'string' },
    campaignId: { type: 'string' },
    campaignData: { type: 'object' },
    regulatory: { type: 'object' },
    ip: { type: 'string' },
    currency: { type: 'string' }
  },
  required: ['nativeId', 'transactionId', 'type', 'amount', 'currency']
}

const constraints = ajv.compile(schema)

export default class TequityTransactionService extends ServiceBase {
  get constraints () {
    return constraints
  }

  /**
   * Publish Tequity transaction to iBankroll (non-blocking)
   * @param {string} transactionId - Transaction UUID
   * @param {object} metadata - Additional metadata
   */
  async publishToIBankroll (transactionId, payload = {}) {
    console.log('========publishToIBankroll=======')
    console.log('Publishing to iBankroll:', { transactionId, payload })
    try {
      const adminBackendUrl = config.get('admin_backend_app_url') || 'http://admin-backend:8080'
      const basicAuthUsername = config.get('basic_auth.username')
      const basicAuthPassword = config.get('basic_auth.password')
      const basicAuthToken = Buffer.from(`${basicAuthUsername}:${basicAuthPassword}`).toString('base64')
      const url = `${adminBackendUrl}/api/v1/ibankroll/casino-bet/transaction/${transactionId}`
      await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basicAuthToken}`
        },
        timeout: 5000
      })
      console.log('Successfully published Tequity transaction to iBankroll:', transactionId)
    } catch (error) {
      // Don't throw - just log the error so transaction flow continues
      console.error('Failed to publish to iBankroll (non-critical):', {
        transactionId,
        error: error.message
      })
    }
  }

  async run () {
    console.log('----- TequityTransactionService START -----')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoGame: CasinoGameModel,
        CasinoTransaction: CasinoTransactionModel
      },
      sequelizeTransaction,
      authToken
    } = this.context

    const {
      nativeId,
      playerId,
      transactionId,
      type,
      // provider,
      amount,
      jackpotAmount,
      game,
      roundId,
      roundFinished,
      category,
      name,
      campaignType,
      campaignId,
      campaignData,
      regulatory,
      ip,
      currency: requestCurrency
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

      // Check if transaction already exists (idempotency)
      const existingTransaction = await CasinoTransactionModel.findOne({
        where: { transactionId: transactionId },
        transaction: sequelizeTransaction
      })

      if (existingTransaction) {
        // Check if this transaction was previously cancelled
        // According to documentation: "It MUST NOT be possible to create new transactions with transactionId which was once cancelled"
        if (existingTransaction.refunded === true) {
          console.error('Transaction ID was previously cancelled:', transactionId)
          return this.addError('TequityCancelledTransactionReuse', 'Cannot create transaction with previously cancelled transaction ID')
        }

        console.log('Transaction already processed (idempotent):', transactionId)

        // Return current balance without modifying account
        return {
          balance: parseFloat(userWallet.amount || 0)
        }
      }

      // Validate game if provided
      let gameRecord = null
      if (game) {
        gameRecord = await CasinoGameModel.findOne({
          where: { gameCode: game },
          transaction: sequelizeTransaction
        })

        if (!gameRecord) {
          console.warn('Game not found:', game)
          // Don't fail - game might not be synced yet
        }
      }

      // Check if round is already finished
      if (roundId && roundFinished) {
        const roundFinishedTransaction = await CasinoTransactionModel.findOne({
          where: {
            roundId: roundId,
            roundClosed: true
          },
          transaction: sequelizeTransaction
        })

        if (roundFinishedTransaction) {
          console.error('Round already finished:', roundId)
          return this.addError('TequityRoundFinished', 'Cannot accept transaction - round already finished')
        }
      }

      let newBalance
      const transactionAmount = parseFloat(amount)

      // Process transaction based on type
      if (type === 'withdraw') {
        // Withdraw = Bet (deduct from balance)
        if (userWallet.amount < transactionAmount) {
          console.error('Insufficient balance for withdraw:', userWallet.amount, 'vs', transactionAmount)
          return this.addError('TequityInsufficientFunds', 'Insufficient balance')
        }

        const balance_before = userWallet.amount;
        newBalance = minus(userWallet.amount, transactionAmount)
        await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

        // Create transaction record
        const transactionData = {
          actioneeId: user.id,
          actioneeType: 'USER',
          currencyId: userWallet.currency.id,
          gameId: gameRecord?.id || null,
          transactionId: transactionId,
          currencyCode: currency,
          roundId: roundId || null,
          roundClosed: roundFinished || false,
          bonus: category === 'promo',
          providerExtraData: { provider: 'tequity' },
          transactionType: 'debit',
          extraData: {
            category: category || 'normal',
            name: name || null,
            campaignType: campaignType || null,
            campaignId: campaignId || null,
            campaignData: campaignData || null,
            jackpotAmount: jackpotAmount || null,
            regulatory: regulatory || null,
            ip: ip || null
          },
          amount: transactionAmount,
          actionType: 'DEBIT'
        }

        const transactionRecord = await CasinoTransactionModel.create(transactionData, {
          transaction: sequelizeTransaction
        })

        // Emit socket event for wallet update
        if (WalletEmitter) {
          WalletEmitter.emitUserWalletBalance({
            balance: newBalance,
            currency: currency
          }, user.id)
        }

        console.log('Withdraw processed successfully:', transactionAmount)

        // Import services for wallet source updates
        const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
        const HandleBonusWageringService = (await import('../bonus/handleBonusWagering.service.js')).default

        console.log('Tequity withdraw - updating wallet sources for wagering tracking', transactionAmount)
        // Update wallet source balances - deduct bet amount
        await UpdateWalletSourceBalancesService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          changeAmount: transactionAmount,
          changeType: 'bet'
        }, this.context)

        // Track wagering in OLD system (UserBonus) - for backward compatibility
        await HandleBonusWageringService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          betAmount: +transactionAmount
        }, this.context)

        // Track wagering in NEW system (WalletSource) - for redemption module
        await HandleMultiSourceWageringService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          betAmount: +transactionAmount
        }, this.context)

        // This code here is responsible to send XP calculation job to the XP queue
        // -------------------- XP JOB ENQUEUE SECTION --------------------
        try {
          // XP Calculation Inputs
          const xpPayload = {
            userId,
            betId: transactionRecord ? transactionRecord.id : transactionId,
            game: `Tequity_${game || 'Unknown'}`,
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
           */
          const xpCurrency = getCurrencyViaTequityMapping[currency.toLowerCase()] || currency.toLowerCase()
          console.log('Determined XP currency for Tequity transaction:', xpCurrency)
          if (xpCurrency === 'sc') {
            // LiveCash
            xpPayload.liveCashPlayed = transactionAmount
            xpPayload.totalXpEarned = transactionAmount * 10
          } else if (xpCurrency === 'gc') {
            // BlueChips
            xpPayload.blueChipsPlayed = transactionAmount
            xpPayload.totalXpEarned = transactionAmount / 100000
          }

          console.log('📊 Sending XP job payload:', xpPayload)

          await axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
            timeout: 5000 // prevent hanging
          })
        } catch (xpError) {
          console.error('❌ Failed to enqueue XP calculation job:', xpError)
          // Do not rethrow — XP queue failure should never block bet placement
        }

        // End of XP calculation job code


        // Publish to iBankroll (non-blocking, status: pending) ONLY after transaction is committed
        if (roundId && transactionRecord && sequelizeTransaction) {
          sequelizeTransaction.afterCommit(() => {
            this.publishToIBankroll(transactionRecord.transactionId, {
              amount: parseFloat(amount),
              payout: 0,
              balance_before,
              balance_after: newBalance,
              status: 'pending',
              provider_response: {
                game: game || name,
                round_id: roundId,
                category: category,
                jackpot_amount: jackpotAmount,
                campaign_data: campaignData
              },
              round_closed: false,
              game_type: 'tequity_originals',
              currency: currency,
              timestamp: Math.floor(Date.now() / 1000)
            }).catch(err => console.error('iBankroll publish error:', err.message))
          })
        }

        console.log('Withdraw processed successfully:', transactionAmount)

        // Import services for wallet source updates
        const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
        const HandleBonusWageringService = (await import('../bonus/handleBonusWagering.service.js')).default

        console.log('Tequity withdraw - updating wallet sources for wagering tracking', transactionAmount)
        // Update wallet source balances - deduct bet amount
        await UpdateWalletSourceBalancesService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          changeAmount: transactionAmount,
          changeType: 'bet'
        }, this.context)

        // Track wagering in OLD system (UserBonus) - for backward compatibility
        await HandleBonusWageringService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          betAmount: +transactionAmount
        }, this.context)

        // Track wagering in NEW system (WalletSource) - for redemption module
        await HandleMultiSourceWageringService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          betAmount: +transactionAmount
        }, this.context)

        // This code here is responsible to send XP calculation job to the XP queue
        // -------------------- XP JOB ENQUEUE SECTION --------------------
        try {
          // XP Calculation Inputs
          const xpPayload = {
            userId,
            betId: transactionRecord ? transactionRecord.id : transactionId,
            game: `Tequity_${game || 'Unknown'}`,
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
           */
          const xpCurrency = getCurrencyViaTequityMapping[currency.toLowerCase()] || currency.toLowerCase()
          console.log('Determined XP currency for Tequity transaction:', xpCurrency)
          if (xpCurrency === 'sc') {
            // LiveCash
            xpPayload.liveCashPlayed = transactionAmount
            xpPayload.totalXpEarned = transactionAmount * 10
          } else if (xpCurrency === 'gc') {
            // BlueChips
            xpPayload.blueChipsPlayed = transactionAmount
            xpPayload.totalXpEarned = transactionAmount / 100000
          }

          console.log('📊 Sending XP job payload:', xpPayload)

          await axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
            timeout: 5000 // prevent hanging
          })
        } catch (xpError) {
          console.error('❌ Failed to enqueue XP calculation job:', xpError)
          // Do not rethrow — XP queue failure should never block bet placement
        }

        // End of XP calculation job code
      } else if (type === 'deposit') {
        // Deposit = Win (add to balance)
        const balance_before = userWallet.amount;
        newBalance = plus(userWallet.amount, transactionAmount)
        await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

        // Create transaction record
        const transactionData = {
          actioneeId: user.id,
          actioneeType: 'USER',
          currencyId: userWallet.currency.id,
          gameId: gameRecord?.id || null,
          transactionId: transactionId,
          currencyCode: currency,
          roundId: roundId || null,
          roundClosed: roundFinished || false,
          bonus: category === 'promo',
          providerExtraData:  { provider: 'tequity' },
          transactionType: 'credit',
          extraData: {
            category: category || 'normal',
            name: name || null,
            campaignData: campaignData || null,
            jackpotAmount: jackpotAmount || null,
            regulatory: regulatory || null,
            ip: ip || null,
            jackpotAmount: jackpotAmount || null,
            regulatory: regulatory || null
          },
          amount: transactionAmount,
          actionType: 'CREDIT'
        }

        const createdTransaction = await CasinoTransactionModel.create(transactionData, {
          transaction: sequelizeTransaction
        })

        console.log('Tequity Deposit - updating wallet sources for wagering tracking', transactionAmount)

        // Import the wallet source balance update service
        const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default

        // Update wallet source balances - add winning amount to track profit
        await UpdateWalletSourceBalancesService.execute({
          userId: user.id,
          userWalletId: userWallet.id,
          changeAmount: transactionAmount,
          changeType: 'win'
        }, this.context)

        // Emit socket events
        if (WalletEmitter) {
          WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
        }

        // Emit live wins if significant amount
        if (LiveWinsEmitter && transactionAmount >= 10) {
          LiveWinsEmitter.emitLiveWins({
            userId: user.id,
            userName: user.user_name || user.email,
            gameName: gameRecord?.gameName || game || 'Casino Game',
            amount: transactionAmount,
            currency: currency
          })
        }

        console.log('Deposit processed successfully:', transactionAmount)

          // Publish to iBankroll (non-blocking, status: settled) ONLY after transaction is committed
          if (roundFinished && roundId && createdTransaction && sequelizeTransaction) {
            sequelizeTransaction.afterCommit(() => {
              this.publishToIBankroll(createdTransaction.transactionId, {
                amount: parseFloat(amount),
                payout: newBalance > balance_before ? newBalance - balance_before : 0,
                balance_before,
                balance_after: newBalance,
                status: 'settled',
                provider_response: {
                  game: game || name,
                  round_id: roundId,
                  category: category,
                  jackpot_amount: jackpotAmount,
                  campaign_data: campaignData
                },
                round_closed: true,
                game_type: 'tequity_originals',
                currency: currency,
                timestamp: Math.floor(Date.now() / 1000)
              }).catch(err => console.error('iBankroll publish error:', err.message))
            })
          }
      }

      // Prepare response
      const response = {
        balance: parseFloat(newBalance || 0)
      }

      console.log('Transaction completed:', transactionId)
      console.log('New balance:', newBalance)
      console.log('----- TequityTransactionService END -----')

      return response
    } catch (error) {
      console.error('Error in TequityTransactionService:', error)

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
