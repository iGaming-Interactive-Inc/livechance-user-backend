import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'
import { minus, divide, plus, times } from 'number-precision'
import { BET_RESULT, BLACKJACK, BLACKJACK_ODDS, DEFAULT_GAME_ID, TRANSACTION_TYPES, USER_TYPES } from '../../../libs/constants'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { canDoubleBet, canInsuranceBet, canSplitBet } from '../../../utils/game.utils'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import sendSlackNotification from '../../betterStack/slackNotifier.service'
import LeaderboardEmitter from '../../../socket-resources/emitters/leaderboardByGame.emitter'

const schema = {
  type: 'object',
  properties: {
    betId: { type: 'number' },
    optInsurance: { type: 'boolean' }
  },
  required: ['betId', 'optInsurance']
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class BlackJackGamePlaceInsuranceService
 * @extends {ServiceBase}
 */
export default class BlackJackGamePlaceInsuranceService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        User: UserModel,
        BlackJackGameBet: BlackJackGameBetModel,
        Currency: CurrencyModel,
        Wallet: WalletModel,
        Transaction: TransactionModel
      },
      sequelizeTransaction,
      auth: {
        id: userId
      }
    } = this.context

    const { betId, optInsurance } = this.args
    let insuranceBetAmount = null
    let insuranceWinAmount = null
    let insuranceResult = null

    const user = await UserModel.findOne({
      where: { id: userId }
    })

    const blackJackGameBet = await BlackJackGameBetModel.findOne({
      where: { id: betId, userId, isInsurance: false, insuranceBetAmount: null },
      transaction: sequelizeTransaction
    })

    if (!blackJackGameBet) {
      return this.addError('InvalidActionErrorType')
    }

    if (!canInsuranceBet(blackJackGameBet.dealerHand)) {
      return this.addError('BlackJackGameInsuranceBetErrorType')
    }

    const userWallet = await WalletModel.findOne({
      where: { ownerType: USER_TYPES.USER, ownerId: userId, currencyId: blackJackGameBet.currencyId },
      include: [{
        attributes: ['code'],
        model: CurrencyModel,
        as: 'currency'
      }],
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })

    if (optInsurance) {
      insuranceBetAmount = divide(blackJackGameBet.betAmount, 2)
      if (insuranceBetAmount > userWallet.amount) {
        return this.addError('NotEnoughBalanceErrorType')
      }

      if (Math.max(blackJackGameBet.dealersPoint, blackJackGameBet.dealersAcePoint) === BLACKJACK) {
        insuranceResult = BET_RESULT.WON
        insuranceWinAmount = times(insuranceBetAmount, BLACKJACK_ODDS.INSURANCE_WIN)
        const profit = minus(insuranceWinAmount, insuranceBetAmount)
        const currentGameSettings = JSON.parse(blackJackGameBet.currentGameSettings)
        if (profit > currentGameSettings.maxProfitAmount) {
          insuranceWinAmount = plus(insuranceBetAmount, currentGameSettings.maxProfitAmount)
        }
      } else {
        insuranceWinAmount = 0
        insuranceResult = BET_RESULT.LOST
      }

      const isPaymentMethodBonus = false

      // Updating user wallet
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })

      // deduct from nonCashAmount first
      // if (userWallet.nonCashAmount >= insuranceBetAmount) {
      //   isPaymentMethodBonus = true
      //   userWallet.nonCashAmount = minus(userWallet.nonCashAmount, insuranceBetAmount)

      //   if (insuranceResult === BET_RESULT.WON) {
      //     userWallet.nonCashAmount = plus(userWallet.nonCashAmount, insuranceWinAmount)
      //   }
      // }
      // else {
      userWallet.amount = minus(userWallet.amount, insuranceBetAmount)

      if (insuranceResult === BET_RESULT.WON) {
        userWallet.amount = plus(userWallet.amount, insuranceWinAmount)
      }
      // }

      await userWallet.save({ transaction: sequelizeTransaction })
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      const betData = {
        userId: blackJackGameBet.userId,
        transactionType: TRANSACTION_TYPES.INSURANCE_BET,
        betAmount: +insuranceBetAmount,
        id: blackJackGameBet.id
      }

      const debitTransactions = (await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        userWallet,
        betData,
        isPaymentMethodBonus
      }, this.context)).result

      await BlackJackGameBetModel.update(
        { insuranceBetAmount, isInsurance: true, insuranceWinAmount, insuranceResult },
        { where: { id: betId, userId } }
      )

      if (insuranceResult === BET_RESULT.WON) {
        const insuranceWinData = {
          userId: blackJackGameBet.userId,
          transactionType: TRANSACTION_TYPES.INSURANCE_WIN,
          winningAmount: +insuranceWinAmount,
          id: blackJackGameBet.id
        }

        await CreateCreditTransactionService.execute({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          userWallet,
          betData: insuranceWinData,
          debitTransaction: debitTransactions
        }, this.context)
      }
    }

    const response = {
      id: blackJackGameBet.id,
      playerHand: blackJackGameBet.playerHand,
      playersPoint: blackJackGameBet.playersPoint,
      playersAcePoint: blackJackGameBet.playersAcePoint,
      canDouble: canDoubleBet(blackJackGameBet.playerHand),
      canSplit: canSplitBet(blackJackGameBet.playerHand),
      dealerHand: blackJackGameBet.dealerHand[0],
      gameResult: blackJackGameBet.gameResult,
      result: blackJackGameBet.result,
      insuranceResult,
      insuranceBetAmount,
      insuranceWinAmount
    }
    console.log(blackJackGameBet.winningAmount, 'winAmountinsurance-----')

    if (blackJackGameBet.winningAmount !== null) {
      const debitTransaction = await TransactionModel.findOne({
        where: {
          betId: blackJackGameBet.id,
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          actioneeId: userId,
          transactionType: TRANSACTION_TYPES.BET
        },
        raw: true,
        transaction: sequelizeTransaction
      })

      // When user wins in insurance policy ,emit winning data for leaderboard
      if (blackJackGameBet.winningAmount > 0) {
        const leaderboardPayload = {
          id: blackJackGameBet.id,
          userId,
          userName: user.userName,
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          gameName: 'Blackjack',
          betAmount: blackJackGameBet.betAmount,
          winningAmount: blackJackGameBet.winningAmount,
          createdAt: blackJackGameBet.createdAt,
          currencyId: blackJackGameBet.currencyId
        }
        LeaderboardEmitter.emitLeaderboard({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          leaderboard: leaderboardPayload
        })
      }

      const winData = {
        userId: blackJackGameBet.userId,
        transactionType: TRANSACTION_TYPES.WIN,
        winningAmount: +blackJackGameBet.winningAmount,
        id: blackJackGameBet.id
      }

      await CreateCreditTransactionService.execute({
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        userWallet,
        betData: winData,
        debitTransaction
      }, this.context)
      if (+blackJackGameBet.currencyId === 1 && blackJackGameBet.winningAmount >= 5) {
        await sendSlackNotification(`${user.userName} won the amount LC${blackJackGameBet.winningAmount} in Blackjack Insurance game`, 'activity')
      }
      response.winningAmount = blackJackGameBet.winningAmount
      response.dealerHand = blackJackGameBet.dealerHand
      response.dealersPoint = blackJackGameBet.dealersPoint
      response.dealersAcePoint = blackJackGameBet.dealersAcePoint
      response.betAmount = blackJackGameBet.betAmount
      response.betCreatedAt = blackJackGameBet.createdAt
      response.currencyId = blackJackGameBet.currencyId
      response.userId = userId
      response.gameId = DEFAULT_GAME_ID.BLACKJACK
      response.serverSeed = blackJackGameBet.serverSeed
      response.clientSeed = blackJackGameBet.clientSeed
    }

    return { ...response }
  }
}
