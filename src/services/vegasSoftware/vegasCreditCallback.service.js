import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { plus } from 'number-precision'
import { getMode } from '../../utils/game.utils'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import LiveWinsEmitter from '../../socket-resources/emitters/liveWinBet.emitter'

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
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasCreditCallbackService ---- START =======================---------')

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoGame: CasinoGameModel,
        CasinoTransaction: CasinoTransactionModel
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
            value: creditAmount.toString(),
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
