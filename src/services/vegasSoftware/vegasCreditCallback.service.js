import jwt from 'jsonwebtoken'
import { plus } from 'number-precision'
import config from '../../configs/app.config'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import LiveWinsEmitter from '../../socket-resources/emitters/liveWinBet.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import { getMode } from '../../utils/game.utils'
import axios from 'axios'
import { providerType } from '../../libs/constants.js'
import ProcessStreamerWinService from '../betBehind/processStreamerWin.service'
import { sequelize } from '../../db/models'
// import HandleMultiSourceWageringService from '../wagering/handleMultiSourceWagering.service'

const schema = {
  type: 'object',
  properties: {
    account_id: { type: 'string' },
    game_transaction_id: { type: 'string' },
    value: {
      type: ['string']
    },
    game_id: { type: ['number', 'string'] },
    game_round_id: { type: 'string' },
    game_type: { type: 'string' },
    note: { type: 'string' },
    game_provider: { type: 'string' },
    round_end: { type: 'boolean' },
    freespins_end: { type: 'boolean' },
    session_id: { type: 'string' },
    context: { type: 'object' },
    hash_key: { type: 'string' }
  },
  required: ['account_id', 'game_transaction_id', 'value', 'game_id', 'game_round_id', 'hash_key']
}

const constraints = ajv.compile(schema)

export default class VegasCreditCallbackService extends ServiceBase {
  get constraints() {
    return constraints
  }

  /**
   * Publish Vegas transaction to iBankroll (non-blocking)
   * @param {string} transactionId - Transaction UUID
   * @param {object} metadata - Additional metadata
   */
  async publishToIBankroll(transactionId, payload = {}) {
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
      // Don't throw - just log the error so transaction flow continues
      console.error('Failed to publish to iBankroll (non-critical):', {
        transactionId,
        error: error.message
      })
    }
  }

  async run() {
    console.log('---------======================== VegasCreditCallbackService ---- START =======================---------')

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
      hash_key,
      round_end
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
            required: false,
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
          amount_credited: [{
            type: getMode(currency),
            value: Number(creditAmount),
            balance_id: userWallet.id.toString()
          }]
        }
      }

      // Credit amount to wallet
      const creditAmount = parseFloat(value)
      const newBalance = plus(userWallet.amount, creditAmount)
      await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

      // Create transaction record
      const transactionData = {
        actioneeId: user.id,
        actioneeType: 'USER',
        currencyId: userWallet.currency.id,
        gameId: game.id,
        transactionId: game_transaction_id,
        currencyCode: currency,
        roundId: game_round_id,
        roundClosed: round_end,
        bonus: false,
        providerExtraData: game_provider,
        transactionType: 'credit',
        extraData: {
          game_type: game_type,
          note: note,
          amount_type: amount_type,
          context: context
        },
        amount: creditAmount,
        actionType: 'CREDIT'
      }

      const transaction = await CasinoTransactionModel.create(transactionData, {
        transaction: sequelizeTransaction
      })

      // Import wallet source balance update service
      const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default

      // Update wallet source balances - add winning amount to track profit
      await UpdateWalletSourceBalancesService.execute({
        userId: user.id,
        userWalletId: userWallet.id,
        changeAmount: creditAmount,
        changeType: 'win'
      }, this.context)

      // Publish to iBankroll if round is closed (non-blocking)
      if (round_end && game_round_id) {
        // Prepare iBankroll payload (credit = win/settle)
        const preBalance = Number(newBalance) - Number(creditAmount);
        const balance_before = preBalance;
        const balance_after = Number(newBalance);
        const status = 'settled';
        const amount = 0; // Credit is a win, not a bet
        const payout = Number(creditAmount);
        const provider_response = {
          game_id: game_id,
          game_type: game_type,
          game_provider: game_provider,
          note: note,
          amount_type: amount_type,
          context: context
        };
        const providerName = game?.provider?.name || game_provider || 'VegasSoftware'
        // Publish to iBankroll only after DB commit, using DB transaction UUID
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
            round_closed: true,
            currency,
            game_type: 'vegas_software',
            provider: providerName,
            provider_type: (game && game?.providerTypeId && providerType.find(p => Number(p.id) === Number(game?.providerTypeId))?.name) || 'game-shows'
          };
          console.log('✌️iBankrollPayload for credit--->', iBankrollPayload)
          this.publishToIBankroll(transaction.transactionId.toString(), iBankrollPayload)
            .catch(err => console.error('iBankroll publish error (credit):', err.message));
        }
        if (sequelizeTransaction?.afterCommit) {
          sequelizeTransaction.afterCommit(async () => {
            publishToIbankroll()

            // Bet-Behind: if streamer is live with Vegas casino game, resolve viewer bets
            const liveStream = await LiveStreamModel.findOne({
              where: { userId: user.id, isLiveStreamActive: true, activeCasinoProvider: 'vegas' }
            })
            if (liveStream) {
              // Sum ALL credits for this round (buy bonuses have multiple credits before round_end)
              const totalWinResult = await CasinoTransactionModel.findOne({
                attributes: [[sequelize.fn('SUM', sequelize.col('amount')), 'totalWin']],
                where: { roundId: game_round_id, actionType: 'CREDIT', actioneeId: user.id },
                raw: true
              })
              const totalRoundWin = parseFloat(totalWinResult?.totalWin || 0)

              ProcessStreamerWinService.execute({
                streamerId: user.id,
                meetingId: liveStream.meetingId,
                winAmount: totalRoundWin,
                providerRoundId: game_round_id,
                provider: 'vegas'
              }, this.context).catch(err => console.error('BetBehind Vegas win processing error:', err))
            }
          })
        } else {
          publishToIbankroll()
        }
      }

      // Prepare response according to Vegas Software documentation
      const response = {
        account_id: user.id.toString(),
        session_id: session_id,
        cash: newBalance.toString(),
        transaction_id: transaction.id.toString(),
        currency: 'USD',
        mode: getMode(currency),
        amount_credited: [{
          type: getMode(currency),
          value: creditAmount.toString(),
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
      if (creditAmount > 0) {
        const liveWinPayload = {
          game: game.name,
          userName: user.userName,
          amount: creditAmount,
          currency: currency,
          createdAt: new Date().toISOString()
        }
        LiveWinsEmitter.emitLiveWins(liveWinPayload)

        // Track winning amount towards playthrough
        // await HandleMultiSourceWageringService.execute({
        //   userId: user.id,
        //   userWalletId: userWallet.id,
        //   betAmount: +creditAmount
        // }, this.context)
      }
      console.log('Credit transaction successful for user:', user.id)
      console.log('Amount credited:', creditAmount, 'New balance:', newBalance)
      console.log('---------======================= VegasCreditCallbackService ---- END =======================---------')

      return response
    } catch (error) {
      console.error('Error in VegasCreditCallbackService:', error)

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
