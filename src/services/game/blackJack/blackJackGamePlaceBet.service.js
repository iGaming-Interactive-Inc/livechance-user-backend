import axios from 'axios'
import { minus, plus, times } from 'number-precision'
import { v4 as uuidv4 } from 'uuid'
import config from '../../../configs/app.config'
import APIError from '../../../errors/api.error'
import { generateServerSeedHash } from '../../../helpers/encryption.helpers'
import { getCachedData } from '../../../helpers/redis.helpers'
import ajv from '../../../libs/ajv'
import { BET_RESULT, BLACKJACK, BLACKJACK_DECK_SIZE, BLACKJACK_ODDS, BLACKJACK_RESULT, DEFAULT_GAME_ID } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import BlackJackGameEmitter from '../../../socket-resources/emitters/blackJackGame.emitter'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { canDoubleBet, canInsuranceBet, canSplitBet, getCardPoints } from '../../../utils/game.utils'
import { getServerSeedCacheKey } from '../../../utils/user.utils'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import BlackJackGameGenerateCardDeckService from './blackJackGameGenerateCardDeck.service'
import BlackJackGetBetsService from './blackJackGetBets.service'
import HandleBonusWageringService from '../../bonus/handleBonusWagering.service'
import HandleMultiSourceWageringService from '../../wagering/handleMultiSourceWagering.service'
import sendSlackNotification from '../../betterStack/slackNotifier.service'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
import LeaderboardEmitter from '../../../socket-resources/emitters/leaderboardByGame.emitter'
const schema = {
  type: 'object',
  properties: {
    betAmount: { $ref: '/blackJackGameBet.json#/properties/betAmount' },
    currencyId: { $ref: '/wallet.json#/properties/currencyId' },
    clientSeed: { $ref: '/blackJackGameBet.json#/properties/clientSeed' }
  },
  required: ['clientSeed', 'betAmount', 'currencyId']
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class BlackJackGamePlaceBetService
 * @extends {ServiceBase}
 */
export default class BlackJackGamePlaceBetService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { betAmount, clientSeed, currencyId } = this.args

    const {
      dbModels: {
        User: UserModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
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
      include: [{
        model: WalletModel,
        as: 'wallets',
        where: { currencyId },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        include: [{
          attributes: ['code'],
          model: CurrencyModel,
          as: 'currency'
        }]
      }],
      transaction: sequelizeTransaction
    })

    // Validations
    if (!user) {
      this.addError('NoWalletFoundErrorType', `no wallet found ${userId}`)
      return
    }

    const userWallet = user.wallets?.length ? user.wallets[0] : null

    if (userWallet.amount < +betAmount) {
      this.addError('NotEnoughBalanceErrorType', `not enough balance walletAmount ${userWallet.amount} betAmount ${betAmount}`)
      return
    }

    // to check previous round is completed or not
    const previousRoundBet = await BlackJackGameBetModel.findOne({
      where: { userId, result: null, gameResult: null, parentBetId: null },
      raw: true,
      transaction: sequelizeTransaction
    })

    if (previousRoundBet) {
      this.addError('BlackJackPreviousRoundNotCompletedErrorType')
      return
    }

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.BLACKJACK.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxProfitAmount = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]

    if (betAmount < +minBetAmount.amount || betAmount > +maxBetAmount.amount) {
      this.addError('BetAmountIsNotInLimitErrorType', `beAmount ${betAmount}`)
      return
    }

    const serverSeed = await getCachedData(getServerSeedCacheKey(userId, DEFAULT_GAME_ID.BLACKJACK))

    if (!serverSeed) {
      this.addError('ServerSeedNotFoundErrorType')
    }

    const cardDeck = (await BlackJackGameGenerateCardDeckService.execute({ clientSeed, serverSeed, deckSize: BLACKJACK_DECK_SIZE })).result

    // Get Cards
    const playerHand = []
    const dealerHand = []

    playerHand.push(cardDeck.shift())
    dealerHand.push(cardDeck.shift())
    playerHand.push(cardDeck.shift())
    dealerHand.push(cardDeck.shift())

    // Calculating points
    const { acePoints: playersAcePoint, cardPoints: playersPoint } = getCardPoints(playerHand)
    const { acePoints: dealersAcePoint, cardPoints: dealersPoint } = getCardPoints(dealerHand)

    let winningAmount = null
    let gameResult = null
    let result = null

    if (Math.max(playersPoint, playersAcePoint) === BLACKJACK && Math.max(dealersPoint, dealersAcePoint) === BLACKJACK) {
      gameResult = BLACKJACK_RESULT.PUSH
      result = BET_RESULT.PUSH
      winningAmount = 0
    } else if (Math.max(dealersPoint, dealersAcePoint) === BLACKJACK) {
      gameResult = BLACKJACK_RESULT.DEALERS_BLACKJACK
      result = BET_RESULT.LOST
      winningAmount = 0
    } else if (Math.max(playersPoint, playersAcePoint) === BLACKJACK) {
      gameResult = BLACKJACK_RESULT.PLAYERS_BLACKJACK
      result = BET_RESULT.WON

      winningAmount = times(betAmount, BLACKJACK_ODDS.BLACKJACK)
      const profit = minus(winningAmount, betAmount)
      if (profit > maxProfitAmount.amount) {
        winningAmount = plus(betAmount, maxProfitAmount.amount)
      }
    }

    // create debit transaction

    try {
      const blackJackGameBet = await BlackJackGameBetModel.create({
        userId: userId,
        betAmount,
        currencyId,
        winningAmount,
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        playerHand,
        playersPoint,
        dealerHand,
        dealersPoint,
        dealersAcePoint,
        playersAcePoint,
        roundId: uuidv4(),
        currentGameSettings: JSON.stringify({
          minOdd: gameSettings.minOdd,
          maxOdd: gameSettings.maxOdd,
          houseEdge: gameSettings.houseEdge,
          minBetAmount: minBetAmount.amount,
          maxBetAmount: maxBetAmount.amount,
          maxProfitAmount: maxProfitAmount.amount
        }),
        clientSeed,
        serverSeed,
        gameResult,
        result
      }, {
        include: {
          model: UserModel,
          as: 'user'
        },
        transaction: sequelizeTransaction
      })

      const isPaymentMethodBonus = false

      // Updating user wallet
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })

      // deduct from nonCashAmount first
      // if (userWallet.nonCashAmount >= betAmount) {
      //   isPaymentMethodBonus = true

      //   if (result !== BET_RESULT.PUSH) {
      //     userWallet.nonCashAmount = minus(userWallet.nonCashAmount, betAmount)
      //     WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      //   }

      //   if (winningAmount !== null) {
      //     userWallet.nonCashAmount = plus(userWallet.nonCashAmount, winningAmount)
      //   }
      // } else {
      if (result !== BET_RESULT.PUSH) {
        userWallet.amount = minus(userWallet.amount, betAmount)
        WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      }

      if (winningAmount !== null) {
        userWallet.amount = plus(userWallet.amount, winningAmount)
      }
      // }

      await userWallet.save({ transaction: sequelizeTransaction })

      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      const debitTransaction = await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        userWallet,
        betData: blackJackGameBet,
        isPaymentMethodBonus
      }, this.context)

      const response = {
        id: blackJackGameBet.id,
        playerHand,
        playersPoint,
        playersAcePoint,
        canInsurance: canInsuranceBet(dealerHand),
        canDouble: canDoubleBet(playerHand),
        canSplit: canSplitBet(playerHand),
        dealerHand: dealerHand.splice(0, 1),
        gameResult,
        result
      }

      if (response.canInsurance && result !== BET_RESULT.WON) {
        delete response.gameResult
        delete response.result
        const { serverSeedHash: nextServerSeedHash } = await generateServerSeedHash(userId)
        return { ...response, nextServerSeedHash }
      }
      // This code here is responsible to send XP calculation job to the XP queue
      // -------------------- XP JOB ENQUEUE SECTION --------------------
      try {
        // XP Calculation Inputs
        const xpPayload = {
          userId,
          betId: blackJackGameBet.id,
          game: 'BlackJack',
          blueChipsPlayed: 0,
          liveCashPlayed: 0,
          totalXpEarned: 0
        }

        /**
         * currencyId = 1 → LiveCash
         * currencyId = 2 → BlueChips
         *
         * XP Rules (from your leveling system doc):
         *  - 1 XP per 100,000 BlueChips played
         *  - 10 XP per 1 LiveCash played
         */
        if (+currencyId === 1) {
          // LiveCash
          xpPayload.liveCashPlayed = betAmount
          xpPayload.totalXpEarned = betAmount * 10
        } else if (+currencyId === 2) {
          // BlueChips
          xpPayload.blueChipsPlayed = betAmount
          xpPayload.totalXpEarned = betAmount / 100000
        }

        // Fire-and-forget: don't await XP call to avoid blocking the transaction
        axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
          timeout: 5000
        }).catch(xpError => {
          console.error('Failed to enqueue XP calculation job:', xpError.message)
        })
      } catch (xpError) {
        console.error('Failed to enqueue XP calculation job:', xpError.message)
      }

      // End of XP calculation job code

      if (winningAmount !== null) {
        await CreateCreditTransactionService.execute({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          userWallet,
          betData: blackJackGameBet,
          debitTransaction
        }, this.context)
        response.winningAmount = winningAmount
        response.dealerHand = blackJackGameBet.dealerHand
        response.dealersPoint = blackJackGameBet.dealersPoint
        response.dealersAcePoint = blackJackGameBet.dealersAcePoint
        response.betAmount = betAmount
        response.betCreatedAt = blackJackGameBet.createdAt
        response.currencyId = currencyId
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
            currencyId: currencyId,
            createdAt: new Date().toISOString()
          }

          await LiveWinsEmitter.emitLiveWins(liveWinPayload)
          if (+currencyId === 1 && winningAmount >= 5) {
            // slack notification
            await sendSlackNotification(`${user.userName} won the amount LC${winningAmount} in BlackJack`, 'activity')
          }
          // When user wins by placing bet emit winning data for leaderboard
          const leaderboardPayload = {
            id: blackJackGameBet.id,
            userId: userId,
            userName: user.userName,
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            gameName: 'Blackjack',
            betAmount: betAmount.toString(),
            winningAmount: winningAmount.toString(),
            createdAt: blackJackGameBet.createdAt ? blackJackGameBet.createdAt.toISOString() : new Date().toISOString(),
            currencyId: currencyId
          }
          LeaderboardEmitter.emitLeaderboard({
            gameId: DEFAULT_GAME_ID.BLACKJACK,
            leaderboard: leaderboardPayload
          })
        }
      }

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      const { serverSeedHash: nextServerSeedHash } = await generateServerSeedHash(userId, DEFAULT_GAME_ID.BLACKJACK)

      return { ...response, nextServerSeedHash }
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
