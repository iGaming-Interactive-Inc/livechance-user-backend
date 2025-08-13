import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { minus } from 'number-precision'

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
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasDebitCallbackService ---- START =======================---------')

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
      hash_key 
    } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { session_id, value, game_round_id, game_transaction_id, hash_key },
        'debit'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for debit request')
        return this.addError('InvalidHashError', 'Hash validation failed')
      }

      // Decode JWT token to get user information
      let decodedToken
      try {
        decodedToken = jwt.verify(session_id, config.get('jwt.loginTokenSecret'))
      } catch (jwtError) {
        console.error('JWT verification failed:', jwtError.message)
        return this.addError('InvalidSessionError', 'Invalid or expired session')
      }

      const { id: userId } = decodedToken

      // Validate account_id matches the user from token
      if (account_id !== userId.toString()) {
        console.error('Account ID mismatch:', account_id, 'vs', userId)
        return this.addError('AccountMismatchError', 'Account ID mismatch')
      }

      // Find user and validate
      const user = await UserModel.findOne({
        where: { 
          id: userId,
          active: true
        },
        include: [{
          model: WalletModel,
          required: false,
          as: 'wallets',
          include: [{
            model: CurrencyModel,
            required: true,
            where: { primary: true },
            as: 'currency'
          }]
        }],
        transaction: sequelizeTransaction
      })

      if (!user) {
        console.error('User not found or inactive:', userId)
        return this.addError('UserNotFoundError', 'User not found or inactive')
      }
      const currency = user.wallets[0].currency.code
      // Get user's wallet for the specified currency
      const userWallet = user.wallets?.find(wallet => wallet.currency?.code === currency)

      if (!userWallet) {
        console.error('User wallet not found for currency:', currency)
        return this.addError('WalletNotFoundError', 'User wallet not found for specified currency')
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
          transaction_id: existingTransaction.id.toString(),
          currency: currency,
          session_id: session_id,
          cash: userWallet.amount.toString(),
          mode: 'Real',
          amount_debited: [{
            type: 'Cash',
            value: parseFloat(value),
            balance_id: userWallet.id.toString()
          }]
        }
      }

      // Validate game exists
      const game = await CasinoGameModel.findOne({
        where: { gameCode: game_id.toString() },
        transaction: sequelizeTransaction
      })

      if (!game) {
        console.error('Game not found:', game_id)
        return this.addError('GameNotFoundError', 'Game not found')
      }

      // Check if user has sufficient balance
      const betAmount = parseFloat(value)
      if (userWallet.amount < betAmount) {
        console.error('Insufficient balance:', userWallet.amount, 'vs', betAmount)
        return this.addError('InsufficientBalanceError', 'Insufficient balance')
      }

      // Deduct amount from wallet
      const newBalance = minus(userWallet.amount, betAmount)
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
        roundClosed: false,
        bonus: amount_type === 'bonus',
        providerExtraData: game_provider,
        transactionType: 'debit',
        extraData: { 
          game_type: game_type,
          note: note,
          context: context,
          amount_type: amount_type
        },
        amount: betAmount,
        actionType: 'BET'
      }

      const casinoTransaction = await CasinoTransactionModel.create(transactionData, {
        transaction: sequelizeTransaction
      })

      // Prepare response according to Vegas Software documentation
      const response = {
        account_id: user.id.toString(),
        session_id: session_id,
        transaction_id: casinoTransaction.id.toString(),
        currency: currency,
        cash: newBalance.toString(),
        mode: 'Real',
        amount_debited: [{
          type: 'Cash',
          value: betAmount,
          balance_id: userWallet.id.toString()
        }]
      }

      console.log('Debit transaction successful for user:', user.id)
      console.log('Amount debited:', betAmount, 'New balance:', newBalance)
      console.log('---------======================= VegasDebitCallbackService ---- END =======================---------')

      return response

    } catch (error) {
      console.error('Error in VegasDebitCallbackService:', error)
      
      if (error.name === 'JsonWebTokenError') {
        return this.addError('InvalidSessionError', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        return this.addError('SessionExpiredError', 'Session token expired')
      } else {
        return this.addError('InternalError', 'Internal server error')
      }
    }
  }
}
