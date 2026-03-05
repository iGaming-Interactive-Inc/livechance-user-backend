import axios from 'axios'
import jwt from 'jsonwebtoken'
import { minus } from 'number-precision'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { getMode } from '../../utils/game.utils'
import config from '../../configs/app.config'
import HandleMultiSourceWageringService from '../wagering/handleMultiSourceWagering.service'
import { providerType } from '../../libs/constants.js'
import ProcessStreamerBetService from '../betBehind/processStreamerBet.service'

const schema = {
  type: 'object',
  properties: {
    account_id: { type: 'string' },
    session_id: { type: 'string' },
    game_id: { type: ['number', 'string'] },
    game_transaction_id: { type: 'string' },
    value: { type: ['number', 'string'] },
    game_round_id: { type: 'string' },
    game_type: { type: 'string' },
    note: { type: 'string' },
    game_provider: { type: 'string' },
    amount_type: { type: 'string' },
    context: { type: 'object' },
    hash_key: { type: 'string' }
  },
  required: ['account_id', 'session_id', 'game_id', 'game_transaction_id', 'value', 'game_round_id', 'hash_key']
}

const constraints = ajv.compile(schema)

export default class VegasDebitCallbackService extends ServiceBase {
  get constraints() {
    return constraints
  }

  async publishToIBankroll (transactionId, payload = {}) {
    try {
      const adminBackendUrl = config.get('admin_backend_app_url')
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
      console.log('Successfully published Vegas transaction to iBankroll:', transactionId)
    } catch (error) {
      console.error('Failed to publish to iBankroll (non-critical):', {
        transactionId,
        error: error.message
      })
    }
  }

  async run() {
    console.log('---------======================== VegasDebitCallbackService ---- START =======================---------')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoGame: CasinoGameModel,
        CasinoTransaction: CasinoTransactionModel,
        GameProvider: GameProviderModel,
        LiveStreamMetadata: LiveStreamModel
      },
      sequelizeTransaction
    } = this.context

    const {
      account_id,
      session_id,
      game_id,
      game_transaction_id,
      value,
      game_round_id,
      game_type,
      note,
      game_provider,
      amount_type,
      context,
      hash_key
    } = this.args

    try {
      // Decode JWT token to get user information
      let decodedToken
      try {
        decodedToken = jwt.verify(session_id, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        this.addError('VegasInvalidSession', 'Invalid or expired session')
        return
      }

      const { id: userId } = decodedToken

      // Validate account_id matches the user from token
      if (account_id !== userId.toString()) {
        console.error('Account ID mismatch:', account_id, 'vs', userId)
        this.addError('VegasInvalidAccount', 'Account ID mismatch')
        return
      }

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
            required: true,
            as: 'currency'
          }]
        }],
        transaction: sequelizeTransaction
      })

      if (!user) {
        console.error('User not found or inactive:', userId)
        this.addError('VegasInvalidAccountID', 'User not found or inactive')
        return
      }

      const currency = user.wallets[0].currency.code

      // Get user's wallet for the specified currency
      const userWallet = user.wallets?.find(wallet => wallet.currency?.code === currency)

      if (!userWallet) {
        console.error('User wallet not found for currency:', currency)
        this.addError('VegasInvalidAccount', 'User wallet not found for specified currency')
        return
      }

      // Validate game exists
      const game = await CasinoGameModel.findOne({
        where: { gameCode: game_id.toString() },
        include: [{ model: GameProviderModel, as: 'provider', attributes: ['id', 'name'] }],
        transaction: sequelizeTransaction
      })

      if (!game) {
        console.error('Game not found:', game_id)
        this.addError('VegasGameNotFound', 'Game not found')
        return
      }

      // Check if user has sufficient balance
      const debitAmount = parseFloat(value)
      if (userWallet.amount < debitAmount) {
        console.error('Insufficient balance for debit:', userWallet.amount, 'vs', debitAmount)
        this.addError('VegasInsufficientBalance', 'Insufficient balance')
        return
      }

      // Check if transaction already exists (idempotency)
      const existingTransaction = await CasinoTransactionModel.findOne({
        where: { transactionId: game_transaction_id },
        transaction: sequelizeTransaction
      })

      if (existingTransaction) {
        console.log('Transaction already processed:', game_transaction_id)
        return {
          account_id: user.id.toString(),
          session_id: session_id,
          cash: userWallet.amount.toString(),
          transaction_id: existingTransaction.id.toString(),
          currency: 'USD',
          mode: getMode(currency),
          sweep_coins: currency === 'SC' ? userWallet.amount.toString() : null,
          gold_coins: currency === 'GC' ? userWallet.amount.toString() : null,
          amount_debited: [{
            type: getMode(currency),
            value: Number(debitAmount),
            balance_id: userWallet.id.toString()
          }]
        }
      }

      // Debit amount from wallet
      const newBalance = minus(userWallet.amount, debitAmount)
      await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

      // Create transaction record
      const transactionData = {
        actioneeId: user.id,
        actioneeType: 'USER',
        currencyId: userWallet.currency.id,
        gameId: game.id,
        transactionId: game_transaction_id,
        currencyCode: 'USD',
        roundId: game_round_id,
        roundClosed: false,
        bonus: false,
        providerExtraData: game_provider,
        transactionType: 'debit',
        extraData: {
          game_type: game_type,
          note: note,
          amount_type: amount_type,
          context: context
        },
        amount: debitAmount,
        actionType: 'DEBIT'
      }

      const transaction = await CasinoTransactionModel.create(transactionData, {
        transaction: sequelizeTransaction
      })

      // Prepare response according to Vegas Software documentation
      const response = {
        account_id: user.id.toString(),
        session_id: session_id,
        cash: newBalance.toString(),
        transaction_id: transaction.id.toString(),
        currency: 'USD',
        mode: getMode(currency),
        amount_debited: [{
          type: getMode(currency),
          value: debitAmount.toString(),
          balance_id: userWallet.id.toString()
        }]
      }
      if (currency === 'SC') {
        response.sweep_coins = newBalance.toString()
      }
      if (currency === 'GC') {
        response.gold_coins = newBalance.toString()
      }
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      console.log('Debit transaction successful for user:', user.id)
      console.log('Amount debited:', debitAmount, 'New balance:', newBalance)
      console.log('---------======================= VegasDebitCallbackService ---- END =======================---------')

      // Import services for wallet source updates
      const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
      const HandleBonusWageringService = (await import('../bonus/handleBonusWagering.service.js')).default

      // Update wallet source balances - deduct bet amount
      await UpdateWalletSourceBalancesService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        changeAmount: debitAmount,
        changeType: 'bet'
      }, this.context)

      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        betAmount: +debitAmount
      }, this.context)

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        betAmount: +debitAmount
      }, this.context)

      // This code here is responsible to send XP calculation job to the XP queue
      // -------------------- XP JOB ENQUEUE SECTION --------------------
      try {
        // XP Calculation Inputs
        const xpPayload = {
          userId,
          betId: transaction.id.toString(),
          game: `Casino_${game.id}`,
          blueChipsPlayed: 0,
          liveCashPlayed: 0,
          totalXpEarned: 0
        }
        /**
         * currencyId = 1 → LiveCash
         * currencyId = 2 → BlueChips
         *
         * XP Rules (from your leveling system doc):
         *  - 1 XP per 100,000 BlueChips played
         *  - 10 XP per 1 LiveCash played
         */
        if (currency === 'SC') {
          // LiveCash
          xpPayload.liveCashPlayed = +debitAmount
          xpPayload.totalXpEarned = +debitAmount * 10
        } else if (currency === 'GC') {
          // BlueChips
          xpPayload.blueChipsPlayed = +debitAmount
          xpPayload.totalXpEarned = +debitAmount / 100000
        }

        // Fire-and-forget: don't await XP call to avoid blocking the transaction
        axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
          timeout: 5000
        }).catch(xpError => {
          console.error('Failed to enqueue XP calculation job:', xpError.message)
        })
      } catch (xpError) {
        console.error('Failed to enqueue XP calculation job:', xpError.message)
      }

      // End of XP calculation job code

      // Prepare iBankroll payload (debit = bet placed)
      const balance_before = Number(userWallet.amount) + Number(debitAmount);
      const balance_after = Number(newBalance);
      const status = 'pending'; // Final status will be updated after round is closed and result is known
      const amount = Number(debitAmount);
      const payout = 0;
      const provider_response = {
        game_id: game_id,
        game_type: game_type,
        game_provider: game_provider,
        note: note,
        amount_type: amount_type,
        context: context
      };

      let providerName = game?.provider?.name
      if (!providerName && game?.providerId) {
        const providerRecord = await GameProviderModel.findByPk(game.providerId, {
          attributes: ['id', 'name'],
          transaction: sequelizeTransaction
        })
        providerName = providerRecord?.name
      }
      if (!providerName) providerName = game_provider || 'VegasSoftware'
      const providerTypeName = (game && game?.providerTypeId && providerType.find(p => Number(p.id) === Number(game?.providerTypeId))?.name) || 'game-shows'

      const publishToIbankroll = () => {
        const iBankrollPayload = {
          amount,
          payout,
          balance_before,
          balance_after,
          status,
          edge: 100 - Number(game?.rtp),
          provider_response,
          metadata: {
            aggregator_field: 'VegasSoftware'
          },
          round_closed: false,
          currency,
          game_type: 'vegas_software',
          provider_type: providerTypeName,
          provider: providerName
        };
        console.log('✌️iBankrollPayload for debit--->', iBankrollPayload)
        this.publishToIBankroll(transaction.transactionId.toString(), iBankrollPayload)
          .catch(err => console.error('iBankroll publish error (debit):', err.message));
      }

      // Publish to iBankroll only after DB commit, using DB transaction UUID
      if (sequelizeTransaction?.afterCommit) {
        sequelizeTransaction.afterCommit(async () => {
          publishToIbankroll()

          // Bet-Behind: if streamer is live with Vegas casino game, process viewer bets
          if (game_round_id) {
            const liveStream = await LiveStreamModel.findOne({
              where: { userId: user.id, isLiveStreamActive: true, activeCasinoProvider: 'vegas' }
            })
            if (liveStream) {
              ProcessStreamerBetService.execute({
                streamerId: user.id,
                meetingId: liveStream.meetingId,
                betAmount: debitAmount,
                providerRoundId: game_round_id,
                provider: 'vegas',
                gameCode: game_id.toString()
              }, this.context).catch(err => console.error('BetBehind Vegas bet processing error:', err))
            }
          }
        })
      } else {
        publishToIbankroll()
      }

      return response
    } catch (error) {
      console.error('Error in VegasDebitCallbackService:', error)

      if (error.name === 'JsonWebTokenError') {
        this.addError('VegasInvalidSession', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        this.addError('VegasInvalidSession', 'Session token expired')
      } else {
        this.addError('VegasTechnicalError', 'Internal server error occurred')
      }
    }
  }
}
