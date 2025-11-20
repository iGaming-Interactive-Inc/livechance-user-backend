import ajv from '../../../libs/ajv'
import { plus, times, minus } from 'number-precision'
import APIError from '../../../errors/api.error'
import ServiceBase from '../../../libs/serviceBase'
import { getCardPoints, getTotalCards } from '../../../utils/game.utils'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import BlackJackGameResolveSplitBetsService from './blackJackGameResolveSplitBets.service'
import { BLACKJACK, BLACKJACK_ODDS, BLACKJACK_RESULT, DEFAULT_GAME_ID, BET_RESULT, TRANSACTION_TYPES, USER_TYPES, BLACKJACK_DECK_SIZE } from '../../../libs/constants'
import BlackJackGameGenerateCardDeckService from './blackJackGameGenerateCardDeck.service'
import BlackJackGameEmitter from '../../../socket-resources/emitters/blackJackGame.emitter'
import BlackJackGetBetsService from './blackJackGetBets.service'
import sendSlackNotification from '../../betterStack/slackNotifier.service'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
import LeaderboardEmitter from '../../../socket-resources/emitters/leaderboardByGame.emitter'

const schema = {
  type: 'object',
  properties: {
    betId: { type: 'number' }
  },
  required: ['betId']
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class BlackJackGameStandService
 * @extends {ServiceBase}
 */
export default class BlackJackGameStandService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { betId } = this.args

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        Transaction: TransactionModel,
        BlackJackGameBet: BlackJackGameBetModel
      },
      sequelizeTransaction,
      auth: {
        id: userId
      }
    } = this.context

    // Fetching user details
    const user = await UserModel.findOne({
      attributes: ['userName'],
      where: {
        id: userId
      },
      transaction: sequelizeTransaction
    })

    // Validations
    if (!user) {
      this.addError('NoWalletFoundErrorType', `no wallet found ${userId}`)
      return
    }

    const blackJackGameBet = await BlackJackGameBetModel.findOne({
      where: { userId, result: null, id: betId },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: BlackJackGameBetModel },
      transaction: sequelizeTransaction
    })

    if (!blackJackGameBet) {
      this.addError('NoPlacedBetFoundErrorType')
      return
    }

    const dealerHand = JSON.parse(JSON.stringify(blackJackGameBet.dealerHand))
    const playerHand = JSON.parse(JSON.stringify(blackJackGameBet.playerHand))

    let winningAmount = null
    let gameResult = null
    let result = null
    let totalCards = 0
    let allBetsInCurrentRound = []
    let profit

    let points = getCardPoints(dealerHand)
    let { acePoints: dealersAcePoint, cardPoints: dealersPoint } = points

    const cardDeck = (await BlackJackGameGenerateCardDeckService.execute({ clientSeed: blackJackGameBet.clientSeed, serverSeed: blackJackGameBet.serverSeed, deckSize: BLACKJACK_DECK_SIZE })).result

    if (blackJackGameBet.isSplit) {
      allBetsInCurrentRound = await BlackJackGameBetModel.findAll({
        where: { userId, roundId: blackJackGameBet.roundId },
        transaction: sequelizeTransaction
      })
      totalCards = getTotalCards(allBetsInCurrentRound)
    } else {
      totalCards = (playerHand.length + dealerHand.length)
    }

    while (Math.max(dealersPoint, dealersAcePoint) <= 16) {
      dealerHand.push(cardDeck[totalCards])

      points = getCardPoints(dealerHand)
      dealersAcePoint = points.acePoints
      dealersPoint = points.cardPoints
      totalCards += 1
    }

    if (blackJackGameBet.isSplit) {
      return (await BlackJackGameResolveSplitBetsService.execute({
        dealerHand: [...dealerHand],
        dealersAcePoint,
        dealersPoint,
        allBets: allBetsInCurrentRound
      }, this.context)).result
    }

    if (dealersPoint > BLACKJACK && dealersAcePoint > BLACKJACK) {
      gameResult = BLACKJACK_RESULT.DEALER_BUST
      result = BET_RESULT.WON
      winningAmount = times(blackJackGameBet.betAmount, BLACKJACK_ODDS.WIN)
    } else if (Math.max(blackJackGameBet.playersPoint, blackJackGameBet.playersAcePoint) === Math.max(dealersPoint, dealersAcePoint)) {
      gameResult = BLACKJACK_RESULT.PUSH
      result = BET_RESULT.PUSH
      winningAmount = 0
    } else if (Math.max(blackJackGameBet.playersPoint, blackJackGameBet.playersAcePoint) === BLACKJACK) {
      gameResult = BLACKJACK_RESULT.PLAYER_WIN
      result = BET_RESULT.WON
      winningAmount = times(blackJackGameBet.betAmount, BLACKJACK_ODDS.WIN)
    } else if (Math.max(dealersPoint, dealersAcePoint) === BLACKJACK) {
      gameResult = BLACKJACK_RESULT.DEALER_WIN
      result = BET_RESULT.LOST
      winningAmount = 0
    } else if (Math.max(dealersPoint, dealersAcePoint) > Math.max(blackJackGameBet.playersPoint, blackJackGameBet.playersAcePoint)) {
      gameResult = BLACKJACK_RESULT.DEALER_WIN
      result = BET_RESULT.LOST
      winningAmount = 0
    } else if (Math.max(blackJackGameBet.playersPoint, blackJackGameBet.playersAcePoint) > Math.max(dealersPoint, dealersAcePoint)) {
      gameResult = BLACKJACK_RESULT.PLAYER_WIN
      result = BET_RESULT.WON
      winningAmount = times(blackJackGameBet.betAmount, BLACKJACK_ODDS.WIN)
    }

    if (winningAmount !== null && winningAmount !== 0) {
      const currentGameSettings = JSON.parse(blackJackGameBet.currentGameSettings)
      profit = minus(winningAmount, blackJackGameBet.betAmount)
      if (profit > currentGameSettings.maxProfitAmount) {
        winningAmount = plus(blackJackGameBet.betAmount, currentGameSettings.maxProfitAmount)
      }
    }

    try {
      // Saving Game State
      const blackJackResult = await blackJackGameBet.update({
        dealerHand: [...dealerHand],
        winningAmount,
        dealersAcePoint,
        dealersPoint,
        gameResult,
        result
      }, { transaction: sequelizeTransaction })
      console.log(winningAmount, 'winAmountGameStanc-----')

      if (winningAmount !== null) {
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

        // if (debitTransaction.paymentMethod === PAYMENT_METHODS.BONUS) {
        //   if (result === BET_RESULT.PUSH) {
        //     userWallet.nonCashAmount = plus(userWallet.nonCashAmount, blackJackGameBet.betAmount)
        //   } else {
        //     userWallet.nonCashAmount = plus(userWallet.nonCashAmount, blackJackGameBet.winningAmount)
        //   }
        // }
        // else {
        if (result === BET_RESULT.PUSH) {
          userWallet.amount = plus(userWallet.amount, blackJackGameBet.betAmount)
        } else {
          userWallet.amount = plus(userWallet.amount, blackJackGameBet.winningAmount)
        }
        // }

        await userWallet.save({ transaction: sequelizeTransaction })

        await CreateCreditTransactionService.execute({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          userWallet,
          betData: blackJackGameBet,
          debitTransaction
        }, this.context)

        WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

        if (blackJackGameBet.result === BET_RESULT.WON) {
          const bet = await BlackJackGetBetsService.execute({ betId: blackJackGameBet.id }, this.context)
          BlackJackGameEmitter.emitBlackJackGameBet(bet.result)
          const liveWinPayload = {
            game: 'Blackjack',
            userName: user.userName,
            amount: winningAmount.toString(),
            currency: userWallet.currency.code,
            // transactionId: blackjackGameBet.id,
            userId: userId,
            // currencyId: currencyId,
            createdAt: new Date().toISOString()
          }

          await LiveWinsEmitter.emitLiveWins(liveWinPayload)
          console.log('notify-----------------------------------------------')
          if (+blackJackGameBet.currencyId === 1 && blackJackGameBet.winningAmount >= 5) {
            // slack notification
            await sendSlackNotification(`${user.userName} won the amount LC${blackJackGameBet.winningAmount} in BlackJack`, 'activity')
          }
          // When user wins by standing , emit winning data for leaderboard
          const leaderboardPayload = {
            id: blackJackGameBet.id,
            userId: userId,
            userName: user.userName,
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            gameName: 'Blackjack',
            betAmount: (blackJackGameBet.betAmount ?? blackJackGameBet.betAmount).toString(),
            winningAmount: (blackJackGameBet.winningAmount ?? winningAmount ?? 0).toString(),
            createdAt: (blackJackGameBet.createdAt ? blackJackGameBet.createdAt.toISOString() : new Date().toISOString()),
            currencyId: blackJackGameBet.currencyId
          }
          LeaderboardEmitter.emitLeaderboard({
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            leaderboard: leaderboardPayload
          })
        }
      }

      return blackJackResult
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
