// src/services/livestream/joinLiveStream.service.js
import { minus } from 'number-precision'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

import { TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import HandleBonusWageringService from '../bonus/handleBonusWagering.service'
import HandleMultiSourceWageringService from '../wagering/handleMultiSourceWagering.service'

const schemas = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    password: { type: 'string' } // optional: required only if livestream record has password
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schemas)

export default class JoinLiveStreamService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    try {
      const {
        args: { meetingId, password },
        context: {
          dbModels: {
            LiveStreamMetadata: LiveStreamMetaDataModel,
            Wallet: WalletModel,
            Transaction: TransactionModel
          },
          auth: { id: userId },
          sequelizeTransaction
        }
      } = this

      // 1) fetch livestream (inside transaction)
      const liveStream = await LiveStreamMetaDataModel.findOne({
        where: { meetingId },
        attributes: ['id', 'password', 'costToEnter', 'userId'],
        transaction: sequelizeTransaction
      })

      if (!liveStream) {
        return this.addError('InvalidMeetingErrorType')
      }

      // 2) if livestream has a password, it must match the provided password
      const livePassword = (liveStream?.dataValues?.password || '').toString()
      if (livePassword && livePassword.length > 0) {
        if (!password || password.toString() !== livePassword) {
          return this.addError('InvalidPasswordErrorType')
        }
      }

      // 3) get costToEnter (if 0 or falsy, allow access with no deduction)
      const costToEnter = Number(liveStream.costToEnter) || 0
      if (costToEnter <= 0) {
        return {
          message: 'Access granted. No entry fee configured for this live stream.',
          meetingId
        }
      }

      // 4) fetch user's wallet (prefer primary, fall back to any wallet)
      let userWallet = await WalletModel.findOne({
        where: { ownerId: userId, ownerType: USER_TYPES.USER, primary: true },
        transaction: sequelizeTransaction
      })

      if (!userWallet) {
        userWallet = await WalletModel.findOne({
          where: { ownerId: userId, ownerType: USER_TYPES.USER },
          transaction: sequelizeTransaction
        })
      }

      if (!userWallet) {
        return this.addError('PrimaryWalletNotFoundErrorType')
      }

      // 5) lock and reload wallet before updating balance
      await userWallet.reload({
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      const currentBalance = Number(userWallet.amount) || 0
      if (currentBalance < costToEnter) {
        return this.addError('NotEnoughBalanceErrorType')
      }

      // 6) deduct amount safely
      userWallet.amount = minus(currentBalance, costToEnter)
      await userWallet.save({ transaction: sequelizeTransaction })

      // 7) create debit transaction (ENTRY_FEE)
      // Use TransactionModel directly to ensure transactionType is ENTRY_FEE
      await TransactionModel.create(
        {
          actioneeType: USER_TYPES.USER,
          actioneeId: userId,
          sourceWalletId: userWallet.id,
          targetWalletId: null, // if you want to credit host, fetch host wallet and set here
          amount: costToEnter,
          status: 'success',
          comments: 'Live stream entry fee',
          transactionType: TRANSACTION_TYPES.ENTRY_FEE,
          meetingId: meetingId
        },
        { transaction: sequelizeTransaction }
      )

      // 8) emit wallet update to client(s)
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      // 9) handle bonus wagering (keeps parity with place-bet flow)
      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute(
        { userId, userWalletId: userWallet.id, betAmount: +costToEnter },
        this.context
      )

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute(
        { userId, userWalletId: userWallet.id, betAmount: +costToEnter },
        this.context
      )

      return {
        message: 'Entry fee processed. Access granted.',
        meetingId,
        deducted: costToEnter,
        walletBalance: userWallet.amount
      }
    } catch (error) {
      console.error('Error in JoinLiveStreamService:', error)
      return this.addError('InternalServerError')
    }
  }
}
