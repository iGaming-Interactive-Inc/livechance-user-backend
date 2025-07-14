import { plus } from 'number-precision'
import { BET_RESULT, DEFAULT_GAME_ID, PAYMENT_METHODS, ROULETTE_GAME_STATE, TRANSACTION_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CreateRollbackTransactionService from '../common/createRollbackTransaction.service'

/**
 *
 *
 * @export
 * @class AtomicRouletteCancelBetService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteCancelBetService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Transaction: TransactionModel,
        Wallet: WalletModel,
        AtomicRouletteBet: AtomicRouletteBetModel,
        AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const currentRound = await AtomicRouletteRoundDetailModel.findOne({ where: { roundState: ROULETTE_GAME_STATE.STARTED } })
    if (!currentRound) return this.addError('NoRoundRunningErrorType')

    const alreadyPlacedBet = await AtomicRouletteBetModel.findOne({
      where: { userId, result: BET_RESULT.PENDING, roundId: currentRound.roundId },
      include: {
        model: TransactionModel,
        as: 'transactions',
        where: {
          transactionType: TRANSACTION_TYPES.BET
        },
        include: ['sourceWallet'],
        required: false
      },
      lock: {
        level: sequelizeTransaction.LOCK.UPDATE,
        of: AtomicRouletteBetModel
      },
      skipLocked: true,
      transaction: sequelizeTransaction
    })
    if (!alreadyPlacedBet) return this.addError('NoPlacedBetFoundErrorType')

    const transactionDetail = alreadyPlacedBet.transactions[0]

    const betAmount = alreadyPlacedBet.betAmount

    const userWallet = transactionDetail.sourceWallet
    await CreateRollbackTransactionService.execute({ debitTransaction: transactionDetail, userWallet, gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE, betData: alreadyPlacedBet }, this.context)

    await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
    if (transactionDetail.paymentMethod === PAYMENT_METHODS.GAME) {
      userWallet.amount = plus(userWallet.amount, betAmount)
    }
    // else {
    //   userWallet.nonCashAmount = plus(userWallet.nonCashAmount, betAmount)
    // }
    await userWallet.save({ transaction: sequelizeTransaction })

    WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

    alreadyPlacedBet.result = BET_RESULT.CANCELLED
    alreadyPlacedBet.winningNumber = 0
    alreadyPlacedBet.winningAmount = 0
    await alreadyPlacedBet.save({ transaction: sequelizeTransaction })

    return currentRound.roundId
  }
}
