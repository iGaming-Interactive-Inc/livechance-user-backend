import ajv from '../../libs/ajv'
import { CASINO_ACTION_TYPE, TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { minus, plus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    cancel_id: { type: 'string' },
    transaction_id: { type: 'string' },
    round: { type: 'string' },
    player: { type: 'string' },
    token: { type: 'string' },
    amount: { type: 'string' },
    currency: { type: 'string' },
    site: { type: 'string' },
    game_code: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**

This service is used to revert any effect made by referenced transaction to player's balance in Operator's platform
@export
@class St8CancelCallbackService
@extends {ServiceBase}
*/
export default class St8CancelCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================= St8CancelCallbackService ---- START =======================---------')
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoTransaction: CasinoTransactionModel
      },
      sequelizeTransaction
    } = this.context

    const responseObject = {}
    let balance

    const { player, token, transaction_id: transactionId, round, cancel_id: cancelId, amount, currency } = this.args

    if (token) {
      let jwtDecoded = {}
      jwtDecoded = jwt.verify(token, config.get('jwt.loginTokenSecret'))

      const jwtDecodeLength = Object.keys(jwtDecoded).length

      if (jwtDecodeLength <= 0) {
        responseObject.status = 'session_expired'
        return responseObject
      }
    }

    const userDetail = await UserModel.findOne({
      where: { id: player },
      include:
        [{
          model: WalletModel,
          lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
          required: true,
          as: 'wallets',
          include: [
            {
              model: CurrencyModel,
              required: true,
              where: { code: currency },
              as: 'currency'
            }
          ]
        }],
      transaction: sequelizeTransaction
    })

    if (!userDetail || !userDetail.active) {
      responseObject.status = 'player_not_found'
      return responseObject
    }

    const userWallet = userDetail.wallets?.length ? userDetail.wallets[0] : null

    const alreadyCanceledCasinoTransaction = await CasinoTransactionModel.findOne({
      where: { transactionId: cancelId }
    })

    if (alreadyCanceledCasinoTransaction) {
      responseObject.status = 'ok'
      responseObject.balance = String(userWallet.amount)
      responseObject.currency = currency
      return responseObject
    }

    const casinoTransaction = await CasinoTransactionModel.findOne({
      where: { transactionId }
    })

    if (!casinoTransaction) {
      responseObject.status = 'transaction_not_found'
      return responseObject
    }

    try {
      const transactionObject = {
        actioneeId: userDetail.id,
        actioneeType: USER_TYPES.USER,
        currencyId: userWallet.currency.id,
        gameId: casinoTransaction.gameId,
        transactionId: cancelId,
        currencyCode: userWallet.currency.code,
        roundId: round || casinoTransaction.roundId,
        amount,
        roundClosed: casinoTransaction.roundClosed,
        actionType: CASINO_ACTION_TYPE.CANCELLED
      }

      if (casinoTransaction.transactionType === 'debit') {
        transactionObject.transactionType = TRANSACTION_TYPES.CREDIT
        await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
        balance = plus(+userWallet.amount, +amount)

        await userWallet.set({ amount: balance }).save({ transaction: sequelizeTransaction })
      } else {
        transactionObject.transactionType = TRANSACTION_TYPES.DEBIT
        await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
        balance = minus(+userWallet.amount, +amount)

        await userWallet.set({ amount: balance }).save({ transaction: sequelizeTransaction })
      }

      await CasinoTransactionModel.create(transactionObject, { transaction: sequelizeTransaction })

      responseObject.status = 'ok'
      responseObject.balance = String(balance)
      responseObject.currency = currency

      await sequelizeTransaction.commit()
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      console.log('---------======================= St8CancelCallbackService ---- END =======================---------')
      return responseObject
    } catch (e) {
      await sequelizeTransaction.rollback()
      console.log('---------======================= St8CancelCallbackService ---- END =======================---------')
      responseObject.status = 'unknown'
      return responseObject
    }
  }
}
