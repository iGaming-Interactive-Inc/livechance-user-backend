import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { plus } from 'number-precision'

const schema = {
  type: 'object',
  properties: {
    account_id: { type: 'string' },
    game_transaction_id: { type: 'string' },
    value: { type: ['number', 'string'] },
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
      game_transaction_id, 
      value, 
      game_id, 
      game_round_id, 
      game_type, 
      note, 
      game_provider, 
      round_end, 
      freespins_end, 
      session_id, 
      context, 
      hash_key 
    } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { session_id, value, game_round_id, game_transaction_id, hash_key },
        'credit'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for credit request')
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
          session_id: session_id,
          cash: userWallet.amount.toString(),
          transaction_id: existingTransaction.id.toString(),
          currency: currency,
          mode: 'Real',
          amount_credited: [{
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

      // Credit amount to wallet
      const winAmount = parseFloat(value)
      const newBalance = plus(userWallet.amount, winAmount)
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
        roundClosed: round_end || false,
        bonus: false,
        providerExtraData: game_provider,
        transactionType: 'credit',
        extraData: { 
          game_type: game_type,
          note: note,
          context: context,
          round_end: round_end,
          freespins_end: freespins_end
        },
        amount: winAmount,
        actionType: 'WIN'
      }

      const casinoTransaction = await CasinoTransactionModel.create(transactionData, {
        transaction: sequelizeTransaction
      })

      // Update round status if round_end is true
      if (round_end) {
        await CasinoTransactionModel.update(
          { roundClosed: true },
          { 
            where: { 
              roundId: game_round_id,
              actioneeId: user.id,
              gameId: game.id
            },
            transaction: sequelizeTransaction
          }
        )
      }

      // Prepare response according to Vegas Software documentation
      const response = {
        account_id: user.id.toString(),
        session_id: session_id,
        cash: newBalance.toString(),
        transaction_id: casinoTransaction.id.toString(),
        currency: currency,
        mode: 'Real',
        amount_credited: [{
          type: 'Cash',
          value: winAmount,
          balance_id: userWallet.id.toString()
        }]
      }

      console.log('Credit transaction successful for user:', user.id)
      console.log('Amount credited:', winAmount, 'New balance:', newBalance)
      console.log('---------======================= VegasCreditCallbackService ---- END =======================---------')

      return response

    } catch (error) {
      console.error('Error in VegasCreditCallbackService:', error)
      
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
