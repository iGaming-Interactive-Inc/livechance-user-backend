import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { validateVegasHashByType } from '../../utils/vegasHashValidation.utils'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import { plus } from 'number-precision'
import APIError from '../../errors/api.error'

const schema = {
  type: 'object',
  properties: {
    account_id: { type: 'string' },
    game_transaction_id: { type: 'string' },
    transaction_id: { type: 'string' },
    value: { type: ['number', 'string'] },
    game_id: { type: ['number', 'string'] },
    game_round_id: { type: 'string' },
    game_type: { type: 'string' },
    note: { type: 'string' },
    game_provider: { type: 'string' },
    session_id: { type: 'string' },
    already_closed_round: { type: 'boolean' },
    hash_key: { type: 'string' }
  },
  required: ['account_id', 'game_transaction_id', 'transaction_id', 'value', 'game_id', 'game_round_id', 'hash_key']
}

const constraints = ajv.compile(schema)

export default class VegasRefundCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================== VegasRefundCallbackService ---- START =======================---------')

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
      transaction_id, 
      value, 
      game_id, 
      game_round_id, 
      game_type, 
      note, 
      game_provider, 
      session_id, 
      already_closed_round, 
      hash_key 
    } = this.args

    try {
      // Validate hash key for security
      const isValidHash = validateVegasHashByType(
        { session_id, value, game_round_id, game_transaction_id, hash_key },
        'refund'
      )

      if (!isValidHash) {
        console.error('Hash validation failed for refund request')
        this.addError('VegasInvalidHash', 'Hash validation failed')
        // Don't return here - let ServiceBase handle the error state
      } else {
        // Decode JWT token to get user information
        let decodedToken
        try {
          decodedToken = jwt.verify(session_id, config.get('jwt.loginTokenSecret'))
        } catch (jwtError) {
          console.error('JWT verification failed:', jwtError.message)
          this.addError('VegasInvalidSession', 'Invalid or expired session')
          // Don't return here - let ServiceBase handle the error state
        }

        if (decodedToken) {
          const { id:userId } = decodedToken

          // Validate account_id matches the user from token
          if (account_id !== userId.toString()) {
            console.error('Account ID mismatch:', account_id, 'vs', userId)
            this.addError('VegasInvalidAccount', 'Account ID mismatch')
            // Don't return here - let ServiceBase handle the error state
          } else {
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
              this.addError('VegasInvalidAccountID', 'User not found or inactive')
              // Don't return here - let ServiceBase handle the error state
            } else {
              const currency = user.wallets[0].currency.code

              // Get user's wallet for the specified currency
              const userWallet = user.wallets?.find(wallet => wallet.currency?.code === currency)

              if (!userWallet) {
                console.error('User wallet not found for currency:', currency)
                this.addError('VegasInvalidAccount', 'User wallet not found for specified currency')
                // Don't return here - let ServiceBase handle the error state
              } else {
                // Check if refund transaction already exists (idempotency)
                const existingRefundTransaction = await CasinoTransactionModel.findOne({
                  where: { transactionId: transaction_id },
                  transaction: sequelizeTransaction
                })

                if (existingRefundTransaction) {
                  console.log('Refund transaction already processed:', transaction_id)
                  this.addError('VegasAlreadyRefunded', 'Refund transaction already exists')
                  // Don't return here - let ServiceBase handle the error state
                } else {
                  // Find the original transaction to refund
                  const originalTransaction = await CasinoTransactionModel.findOne({
                    where: { transactionId: game_transaction_id },
                    transaction: sequelizeTransaction
                  })

                  if (!originalTransaction) {
                    console.error('Original transaction not found:', game_transaction_id)
                    this.addError('VegasUnknownTransaction', 'Original transaction not found')
                    // Don't return here - let ServiceBase handle the error state
                  } else {
                    // Check if already refunded
                    if (originalTransaction.refunded) {
                      console.error('Transaction already refunded:', game_transaction_id)
                      this.addError('VegasAlreadyRefunded', 'Transaction already refunded')
                      // Don't return here - let ServiceBase handle the error state
                    } else {
                      // Validate game exists
                      const game = await CasinoGameModel.findOne({
                        where: { gameCode: game_id.toString() },
                        transaction: sequelizeTransaction
                      })

                      if (!game) {
                        console.error('Game not found:', game_id)
                        this.addError('VegasGameNotFound', 'Game not found')
                        // Don't return here - let ServiceBase handle the error state
                      } else {
                        // Credit refund amount to wallet
                        const refundAmount = parseFloat(value)
                        const newBalance = plus(userWallet.amount, refundAmount)
                        await userWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

                        // Mark original transaction as refunded
                        await originalTransaction.update({ 
                          refunded: true,
                          refundTransactionId: transaction_id
                        }, { transaction: sequelizeTransaction })

                        // Create refund transaction record
                        const refundTransactionData = {
                          actioneeId: user.id,
                          actioneeType: 'USER',
                          currencyId: userWallet.currency.id,
                          gameId: game.id,
                          transactionId: transaction_id,
                          currencyCode: currency,
                          roundId: game_round_id,
                          roundClosed: already_closed_round || false,
                          bonus: false,
                          providerExtraData: game_provider,
                          transactionType: 'refund',
                          extraData: { 
                            game_type: game_type,
                            note: note,
                            original_transaction_id: game_transaction_id,
                            already_closed_round: already_closed_round
                          },
                          amount: refundAmount,
                          actionType: 'REFUND'
                        }

                        const refundTransaction = await CasinoTransactionModel.create(refundTransactionData, {
                          transaction: sequelizeTransaction
                        })

                        // Prepare response according to Vegas Software documentation
                        const response = {
                          account_id: user.id.toString(),
                          session_id: session_id,
                          cash: newBalance,
                          transaction_id: refundTransaction.id.toString(),
                          currency: currency,
                          mode: 'Real',
                          amount_credited: [{
                            type: 'Cash',
                            value: parseFloat(value),
                            balance_id: userWallet.id.toString()
                          }]
                        }

                        console.log('Refund transaction successful for user:', user.id)
                        console.log('Amount refunded:', refundAmount, 'New balance:', newBalance)
                        console.log('---------======================= VegasRefundCallbackService ---- END =======================---------')

                        return response
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }

    } catch (error) {
      console.error('Error in VegasRefundCallbackService:', error)
      
      if (error.name === 'JsonWebTokenError') {
        this.addError('VegasInvalidSession', 'Invalid session token')
      } else if (error.name === 'TokenExpiredError') {
        this.addError('VegasInvalidSession', 'Session token expired')
      } else {
        this.addError('VegasTechnicalError', 'Internal server error occurred')
      }
      // Don't return here - let ServiceBase handle the error state
    }
  }
}
