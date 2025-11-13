import { plus, minus } from 'number-precision'
import ajv from '../../../libs/ajv'
import { TRANSACTION_STATUS, TRANSACTION_TYPES, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import LiveChatsEmitter from '../../../socket-resources/emitters/chat.emitters'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CreateHostWalletTransactionCredit from '../common/createHostwalletTransactionCredit.service'
import CreateHostWalletTransactionDebit from '../common/createHostWalletTransactionDebit.service'
import TransactionEmitter from '../../../socket-resources/emitters/transaction.emitter'
import HostWalletEmitter from '../../../socket-resources/emitters/hostWallet.emitter'
import GameSettingsService from '../common/gameSettings.service'

const schema = {
  type: 'object',
  properties: {
    tipAmount: { type: 'number' },
    hostId: { type: 'string' },
    liveStreamId: { type: 'string' },
    currencyId: { type: 'string' }
  },
  required: ['tipAmount', 'hostId', 'liveStreamId', 'currencyId']
}
const constraints = ajv.compile(schema)

export default class SendTipService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { tipAmount, hostId, liveStreamId, currencyId } = this.args
    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Chat: UserChatModel,
        LiveStreamMetadata: LiveStreamModel,
        PaymentTransaction: PaymentTransactionModel // <-- ADD THIS
      },
      sequelizeTransaction,
      auth: { id: senderId }
    } = this.context

    const liveStreamExist = await LiveStreamModel.findOne({
      where: {
        meetingId: liveStreamId,
        userId: hostId,
        isLiveStreamActive: true
      }
    })
    if (!liveStreamExist) return this.addError('LiveStreamNotFoundErrorType')

    const gameSettings = (await GameSettingsService.execute({ gameId: '5' }, this.context)).result
    const deductedAmount = (gameSettings.dataValues.tipHouseEdge / 100) * tipAmount
    const updatedTipAmount = minus(tipAmount, deductedAmount)

    const sender = await UserModel.findOne({
      where: { id: senderId },
      transaction: sequelizeTransaction
    })
    if (!sender) return this.addError('UserNotExistsErrorType')

    const senderWallet = await WalletModel.findOne({
      where: { ownerId: senderId, currencyId, ownerType: USER_TYPES.USER },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })
    if (!senderWallet) return this.addError('NoWalletFoundErrorType')

    await senderWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
    if (+senderWallet.amount < +updatedTipAmount) return this.addError('NotEnoughBalanceErrorType')

    await senderWallet.set({ amount: senderWallet.amount - updatedTipAmount }).save({ transaction: sequelizeTransaction })

    const receiverWallet = await WalletModel.findOne({
      where: { ownerId: hostId, currencyId },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })

    await receiverWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
    await receiverWallet.set({
      nonCashAmount: plus(+receiverWallet.nonCashAmount, +updatedTipAmount)
    }).save({ transaction: sequelizeTransaction })

    const debitTransaction = await CreateHostWalletTransactionDebit.run({
      sourceWalletId: senderWallet.id,
      targetWalletId: receiverWallet.id,
      amount: updatedTipAmount,
      userId: senderId,
      hostId,
      transactionType: TRANSACTION_TYPES.TIP_DEBIT,
      meetingId: liveStreamId
    }, this.context)

    let creditTransaction
    try {
      creditTransaction = await CreateHostWalletTransactionCredit.run({
        sourceWalletId: senderWallet.id,
        targetWalletId: receiverWallet.id,
        amount: updatedTipAmount,
        userId: senderId,
        hostId,
        debitTransactionId: debitTransaction.transactionId,
        transactionType: TRANSACTION_TYPES.TIP_CREDIT,
        meetingId: liveStreamId
      }, this.context)

      // ✅ Create payment transaction for the tip
      await PaymentTransactionModel.create({
        actioneeType: USER_TYPES.USER,
        actioneeId: hostId,
        userId: senderId,
        hostId,
        amount: updatedTipAmount,
        currencyId: '2',
        transactionType: TRANSACTION_TYPES.TIP_TRANSACTION,
        status: TRANSACTION_STATUS.SUCCESS,
        referenceTransactionId: creditTransaction.transactionId, // Optional: tie to credit txn
        metadata: {
          liveStreamId,
          tipAmount,
          deductedHouseEdge: deductedAmount
        }
      }, { transaction: sequelizeTransaction })
    } catch (error) {
      await creditTransaction?.set({ status: TRANSACTION_STATUS.FAILED })
    } finally {
      await creditTransaction?.save({ transaction: sequelizeTransaction })
      await sequelizeTransaction.commit()
    }

    // Send tip message in chat
    const message = 'Sent a tip!'

    const userChat = await UserChatModel.create({
      actioneeId: sender.id,
      message,
      hostId,
      isPrivate: false,
      liveStreamId,
      containTip: true
    })

    LiveChatsEmitter.emitLiveChats({
      user: {
        userName: sender.userName,
        profileImageUrl: sender.profileImageUrl
      },
      id: userChat.id,
      message,
      userId: sender.id,
      hostId,
      meetingId: liveStreamId,
      containTip: true,
      createdAt: new Date()
    })

    WalletEmitter.emitUserWalletBalance(senderWallet?.toJSON(), senderWallet.ownerId)
    HostWalletEmitter.emitHostWalletBalance(receiverWallet?.toJSON(), receiverWallet.ownerId)

    TransactionEmitter.emitTransaction({
      ...creditTransaction?.toJSON(),
      amount: updatedTipAmount,
      debitTransactionId: debitTransaction?.transactionId
    })

    return { message: 'Tip sent successfully' }
  }
}
