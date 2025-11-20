import ajv from '../../../libs/ajv'
import { plus } from 'number-precision'
import APIError from '../../../errors/api.error'
import ServiceBase from '../../../libs/serviceBase'
import { canDoubleBet, getCardPoints, getTotalCards } from '../../../utils/game.utils'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import { BLACKJACK, BLACKJACK_RESULT, DEFAULT_GAME_ID, BET_RESULT, TRANSACTION_TYPES, USER_TYPES, BLACKJACK_DECK_SIZE } from '../../../libs/constants'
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
 * @class BlackJackGameHitService
 * @extends {ServiceBase}
 */
export default class BlackJackGameHitService extends ServiceBase {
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

    const user = await UserModel.findOne({
      where: { id: userId }
    })

    const blackJackGameBet = await BlackJackGameBetModel.findOne({
      where: { userId, id: betId, result: null },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: BlackJackGameBetModel },
      transaction: sequelizeTransaction
    })

    if (!blackJackGameBet) {
      this.addError('NoPlacedBetFoundErrorType')
      return
    }

    const playerHand = JSON.parse(JSON.stringify(blackJackGameBet.playerHand))

    const cardDeck = (await BlackJackGameGenerateCardDeckService.execute({ clientSeed: blackJackGameBet.clientSeed, serverSeed: blackJackGameBet.serverSeed, deckSize: BLACKJACK_DECK_SIZE })).result

    if (blackJackGameBet.isSplit) {
      if (Math.max(blackJackGameBet.playersPoint, blackJackGameBet.playersAcePoint) > BLACKJACK) {
        this.addError('BlackJackGameSplitHitErrorType')
        return
      }

      const allBetsInCurrentRound = await BlackJackGameBetModel.findAll({
        where: { userId, roundId: blackJackGameBet.roundId },
        transaction: sequelizeTransaction
      })
      playerHand.push(cardDeck[getTotalCards(allBetsInCurrentRound)])
    } else {
      playerHand.push(cardDeck[(blackJackGameBet.playerHand.length + blackJackGameBet.dealerHand.length)])
    }

    const { acePoints: playersAcePoint, cardPoints: playersPoint } = getCardPoints(playerHand)

    let winningAmount = null
    let gameResult = null
    let result = null

    if (!blackJackGameBet.isSplit) {
      if (playersPoint > BLACKJACK && playersAcePoint > BLACKJACK) {
        gameResult = BLACKJACK_RESULT.PLAYER_BUST
        result = BET_RESULT.LOST
        winningAmount = 0
      }
    }

    let isDouble = false
    if (canDoubleBet(playerHand)) isDouble = true
    try {
      // Saving Game State
      await blackJackGameBet.update({
        playerHand: [...playerHand],
        winningAmount,
        playersAcePoint,
        playersPoint,
        gameResult,
        result,
        isDouble
      }, { transaction: sequelizeTransaction })

      const response = {
        id: betId,
        playerHand: blackJackGameBet.playerHand,
        playersPoint,
        playersAcePoint,
        gameResult,
        result,
        double: isDouble
      }

      if (blackJackGameBet.isSplit) {
        return response
      }

      console.log(winningAmount, 'winAmountInHit----------------------------------------')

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
        //   userWallet.nonCashAmount = plus(userWallet.nonCashAmount, blackJackGameBet.winningAmount)
        // } else {
        userWallet.amount = plus(userWallet.amount, blackJackGameBet.winningAmount)
        // }

        await userWallet.save({ transaction: sequelizeTransaction })

        await CreateCreditTransactionService.execute({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          userWallet,
          betData: blackJackGameBet,
          debitTransaction
        }, this.context)

        WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
        response.winningAmount = winningAmount
        response.dealerHand = blackJackGameBet.dealerHand
        response.dealersPoint = blackJackGameBet.dealersPoint
        response.dealersAcePoint = blackJackGameBet.dealersAcePoint
        response.betAmount = +blackJackGameBet.betAmount
        response.betCreatedAt = blackJackGameBet.createdAt
        response.currencyId = blackJackGameBet.currencyId
        response.userId = userId
        response.gameId = DEFAULT_GAME_ID.BLACKJACK
        response.serverSeed = blackJackGameBet.serverSeed
        response.clientSeed = blackJackGameBet.clientSeed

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
          console.log('notify---------------------------')
          if (winningAmount >= 5) {
            console.log('insideIt--')
            // slack notification
            await sendSlackNotification(` ${user.userName} won the amount $${blackJackGameBet.winningAmount} in Blackjack `, 'activity')
          }
          // When user wins by hitting a card emit winning data for leaderboard
          const leaderboardPayload = {
            id: blackJackGameBet.id,
            userId,
            userName: user.userName,
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            gameName: 'Blackjack',
            betAmount: blackJackGameBet.betAmount.toString(),
            winningAmount: winningAmount.toString(),
            currencyId: blackJackGameBet.currencyId,
            createdAt: (blackJackGameBet.createdAt ? blackJackGameBet.createdAt.toISOString() : new Date().toISOString())
          }
          LeaderboardEmitter.emitLeaderboard({
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            leaderboard: leaderboardPayload
          })
        }
      }

      return response
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
