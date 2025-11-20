import ajv from '../../libs/ajv'
import { CASINO_ACTION_TYPE, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import { minus } from 'number-precision'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'
import sendSlackNotification from '../betterStack/slackNotifier.service'

const schema = {
  type: 'object',
  properties: {
    player: { type: 'string' },
    site: { type: 'string' },
    transaction_id: { type: 'string' },
    amount: { type: 'string' },
    currency: { type: 'string' },
    game_code: { type: ['string', 'null'] },
    developer_code: { type: 'string' },
    provider_kind: { type: 'string' },
    provider: {
      type: 'object',
      properties: {
        transaction_id: { type: 'string' },
        amount: { type: 'string' },
        currency: { type: 'string' },
        player: { type: ['string', 'null'] }
      }
    }
  }
}

const constraints = ajv.compile(schema)

/**
This service is used to debit from user wallet for campaign or tournament entrance fee
@export
@class St8BuyinCallbackService
@extends {ServiceBase}
*/
export default class St8BuyinCallbackService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    console.log('---------======================= St8BuyinCallbackService ---- START =======================---------')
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

    const { player, site, transaction_id: transactionId, developer_code: developerCode, amount, currency, provider_kind: providerKind, provider } = this.args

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

    try {
      if (+userWallet.amount < +amount) {
        responseObject.status = 'ok'
        responseObject.balance = String(userWallet.amount)
        responseObject.currency = currency
        return responseObject
      }
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
      balance = minus(+userWallet.amount, +amount)

      await userWallet.set({ amount: balance }).save({ transaction: sequelizeTransaction })

      const transactionObject = {
        actioneeId: userDetail.id,
        actioneeType: USER_TYPES.USER,
        currencyId: userWallet.currency.id,
        transactionId,
        currencyCode: userWallet.currency.code,
        providerExtraData: provider,
        transactionType: providerKind,
        extraData: { site, developerCode },
        amount,
        actionType: CASINO_ACTION_TYPE.BUYIN
      }

      await CasinoTransactionModel.create(transactionObject, { transaction: sequelizeTransaction })

      console.log('insideIt--')
      // slack notification
      await sendSlackNotification(` ${userDetail.userName} cancel callback the amount $${amount}`, 'activity')

      responseObject.status = 'ok'
      responseObject.balance = String(balance)
      responseObject.currency = currency

      await sequelizeTransaction.commit()
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      console.log('---------======================= St8BuyinCallbackService ---- END =======================---------')
      return responseObject
    } catch (e) {
      await sequelizeTransaction.rollback()
      console.log('---------======================= St8BuyinCallbackService ---- END =======================---------')
      responseObject.status = 'unknown'
      return responseObject
    }
  }
}
