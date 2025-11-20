import ajv from '../../libs/ajv'
import { CASINO_ACTION_TYPE, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { plus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import jwt from 'jsonwebtoken'
import config from '../../configs/app.config'
import sendSlackNotification from '../betterStack/slackNotifier.service'

const schema = {
  type: 'object',
  properties: {
    player: { type: 'string' },
    site: { type: 'string' },
    token: { type: 'string' },
    transaction_id: { type: 'string' },
    round: { type: 'string' },
    round_closed: { type: 'boolean' },
    game_code: { type: 'string' },
    developer_code: { type: 'string' },
    amount: { type: 'string' },
    currency: { type: 'string' },
    provider_kind: { type: 'string' },
    provider: {
      type: 'object',
      properties: {
        transaction_id: { type: 'string' },
        amount: { type: 'string' },
        currency: { type: 'string' },
        player: { type: ['string', 'null'] },
        round: { type: 'string' }
      }
    },
    bonus: {
      type: ['object', 'null']
    }
  }
}

const constraints = ajv.compile(schema)

/**

This service is used to credit from user wallet
@export
@class St8CreditCallbackService
@extends {ServiceBase}
*/
export default class St8CreditCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================= St8CreditCallbackService ---- START =======================---------')
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        CasinoTransaction: CasinoTransactionModel,
        CasinoGame: CasinoGameModel
      },
      sequelizeTransaction
    } = this.context

    const responseObject = {}
    let balance

    const { player, site, token, transaction_id: transactionId, round, round_closed: roundClosed, game_code: gameCode, developer_code: developerCode, amount, currency, provider_kind: providerKind, provider, bonus } = this.args

    let jwtDecoded = {}
    jwtDecoded = jwt.verify(token, config.get('jwt.loginTokenSecret'))
    const jwtDecodeLength = Object.keys(jwtDecoded).length

    if (jwtDecodeLength <= 0) {
      responseObject.status = 'session_expired'
      return responseObject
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

    const alreadyCreditedCasinoTransaction = await CasinoTransactionModel.findOne({
      where: { transactionId }
    })

    if (alreadyCreditedCasinoTransaction) {
      responseObject.status = 'ok'
      responseObject.balance = String(userWallet.amount)
      responseObject.currency = currency
      return responseObject
    }

    const checkCasinoGameExist = await CasinoGameModel.findOne({
      where: { gameCode }
    })

    if (!checkCasinoGameExist) {
      responseObject.status = 'game_disabled'
      return responseObject
    }

    try {
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
      balance = plus(+userWallet.amount, +amount)
      await userWallet.set({ amount: balance }).save({ transaction: sequelizeTransaction })

      const transactionObject = {
        actioneeId: userDetail.id,
        actioneeType: USER_TYPES.USER,
        currencyId: userWallet.currency.id,
        gameId: checkCasinoGameExist.id,
        transactionId,
        currencyCode: userWallet.currency.code,
        roundId: round,
        roundClosed,
        bonus,
        providerExtraData: provider,
        transactionType: providerKind,
        extraData: { site, developerCode },
        amount,
        actionType: CASINO_ACTION_TYPE.WIN
      }

      await CasinoTransactionModel.create(transactionObject, { transaction: sequelizeTransaction })

      if (amount >= 5) {
        console.log('insideIt--')
        // slack notification
        await sendSlackNotification(` ${userDetail.userName} won the amount $${amount} in casino game ${checkCasinoGameExist.title}`, 'activity')
      }
      responseObject.status = 'ok'
      responseObject.balance = String(balance)
      responseObject.currency = currency

      await sequelizeTransaction.commit()
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      console.log('---------======================= St8CreditCallbackService ---- END =======================---------')
      return responseObject
    } catch (e) {
      await sequelizeTransaction.rollback()
      console.log('---------======================= St8CreditCallbackService ---- END =======================---------')
      responseObject.status = 'unknown'
      return responseObject
    }
  }
}
