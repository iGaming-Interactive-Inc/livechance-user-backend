import { Op } from 'sequelize'
import ajv from '../../../libs/ajv'
import { minus } from 'number-precision'
import APIError from '../../../errors/api.error'
import ServiceBase from '../../../libs/serviceBase'
import { BLACKJACK_DECK_SIZE, DEFAULT_GAME_ID, BET_RESULT } from '../../../libs/constants'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import { canSplitBet, getCardPoints, getTotalCards } from '../../../utils/game.utils'
import BlackJackGameGenerateCardDeckService from './blackJackGameGenerateCardDeck.service'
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
 * @class BlackJackGameSplitBetService
 * @extends {ServiceBase}
 */
export default class BlackJackGameSplitBetService extends ServiceBase {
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
        BlackJackGameBet: BlackJackGameBetModel
      },
      sequelizeTransaction,
      auth: {
        id: userId
      }
    } = this.context

    const blackJackGameBet = await BlackJackGameBetModel.findOne({
      where: { userId, id: betId },
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: BlackJackGameBetModel },
      transaction: sequelizeTransaction
    })

    // to check bet exists
    if (!blackJackGameBet) {
      this.addError('NoPlacedBetFoundErrorType')
      return
    }

    // to check split bet is placed or not
    if (blackJackGameBet.isSplit) {
      return this.addError('BlackJackGameSplitBetAlreadyPlacedErrorType')
    }

    // Fetching user details
    const user = await UserModel.findOne({
      attributes: ['userName'],
      where: {
        id: userId
      },
      include: [{
        model: WalletModel,
        as: 'wallets',
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { currencyId: blackJackGameBet.currencyId },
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

    if (userWallet.amount < +blackJackGameBet.betAmount) {
      this.addError('NotEnoughBalanceErrorType', `not enough balance walletAmount ${userWallet.amount} betAmount ${+blackJackGameBet.betAmount}`)
      return
    }

    const blackJackGameSplitBets = await blackJackGameBet.getSplitBets({ transaction: sequelizeTransaction })

    // to check bet can be split or split already
    if (!canSplitBet(blackJackGameBet.playerHand) || blackJackGameSplitBets.length !== 0) {
      this.addError('BlackJackGameSplitBetErrorType')
      return
    }

    const playerHand = [blackJackGameBet.playerHand[0]]

    const splitHand = [blackJackGameBet.playerHand[1]]

    const allBetsInCurrentRound = await BlackJackGameBetModel.findAll({
      where: { userId, roundId: blackJackGameBet.roundId },
      transaction: sequelizeTransaction
    })

    const cardDeck = (await BlackJackGameGenerateCardDeckService.execute({ clientSeed: blackJackGameBet.clientSeed, serverSeed: blackJackGameBet.serverSeed, deckSize: BLACKJACK_DECK_SIZE })).result

    const totalCards = getTotalCards(allBetsInCurrentRound)

    playerHand.push(cardDeck[totalCards])
    splitHand.push(cardDeck[totalCards + 1])

    try {
      const { acePoints: playersAcePoint, cardPoints: playersPoint } = getCardPoints(playerHand)
      const { acePoints: splitplayersAcePoint, cardPoints: splitplayersPoint } = getCardPoints(splitHand)

      blackJackGameBet.playerHand = playerHand
      blackJackGameBet.playersAcePoint = playersAcePoint
      blackJackGameBet.playersPoint = playersPoint
      blackJackGameBet.isSplit = true

      await blackJackGameBet.save({ transaction: sequelizeTransaction })

      const splitBet = await BlackJackGameBetModel.create({
        userId: userId,
        betAmount: blackJackGameBet.betAmount,
        currencyId: blackJackGameBet.currencyId,
        parentBetId: blackJackGameBet.id,
        playerHand: splitHand,
        playersPoint: splitplayersPoint,
        isSplit: true,
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        roundId: blackJackGameBet.roundId,
        dealerHand: blackJackGameBet.dealerHand,
        dealersPoint: blackJackGameBet.dealersPoint,
        dealersAcePoint: blackJackGameBet.dealersAcePoint,
        playersAcePoint: splitplayersAcePoint,
        currentGameSettings: blackJackGameBet.currentGameSettings,
        clientSeed: blackJackGameBet.clientSeed,
        serverSeed: blackJackGameBet.serverSeed
      }, {
        include: {
          model: UserModel,
          as: 'user'
        },
        transaction: sequelizeTransaction
      })

      const isPaymentMethodBonus = false
      const betAmount = +blackJackGameBet.betAmount

      // Updating user wallet
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })

      // deduct from nonCashAmount first
      // if (userWallet.nonCashAmount >= betAmount) {
      //   isPaymentMethodBonus = true
      //   userWallet.nonCashAmount = minus(userWallet.nonCashAmount, betAmount)
      // }
      // else {
      userWallet.amount = minus(userWallet.amount, betAmount)
      // }

      await userWallet.save({ transaction: sequelizeTransaction })

      await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.BLACKJACK,
        userWallet,
        betData: splitBet,
        isPaymentMethodBonus
      }, this.context)

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      if (splitBet.result === BET_RESULT.WON) {
        const liveWinPayload = {
          game: 'BlackJack',
          userName: user.userName,
          winningAmount: splitBet.winningAmount.toString(),
          currency: userWallet.currency.code,
          userId,
          currencyId: userWallet.currency.id
        }
        await LiveWinsEmitter.emitLiveWins(liveWinPayload)
        
       //When user wins by splitting , emit winning data for leaderboard
        const leaderboardPayload = {
          id: splitBet.id,
          userId,
          userName: user.userName,
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          gameName: 'Blackjack',
          betAmount: splitBet.betAmount.toString(),
          winningAmount: splitBet.winningAmount.toString(),
          createdAt: splitBet.createdAt ? splitBet.createdAt.toISOString() : new Date().toISOString(),
          currencyId: splitBet.currencyId
        }
        LeaderboardEmitter.emitLeaderboard({
          gameId: DEFAULT_GAME_ID.BLACKJACK,
          leaderboard: leaderboardPayload
        })
      }
      const mainBet = await BlackJackGameBetModel.findOne({
        where: { userId, roundId: blackJackGameBet.roundId, parentBetId: null },
        attributes: [
          'id', 'playerHand', 'dealerHand', 'playersPoint', 'playersAcePoint', 'isDouble',
          'isSplit', 'result', 'gameResult', 'parentBetId', 'roundId'],
        raw: true,
        transaction: sequelizeTransaction
      })

      const splitBets = await BlackJackGameBetModel.findAll({
        where: { userId, roundId: blackJackGameBet.roundId, parentBetId: { [Op.not]: null } },
        attributes: [
          'id', 'playerHand', 'playersPoint', 'playersAcePoint', 'isDouble',
          'isSplit', 'result', 'gameResult', 'parentBetId', 'roundId'],
        transaction: sequelizeTransaction
      })

      return {
        ...mainBet,
        dealerHand: [mainBet.dealerHand[0]],
        splitBets
      }
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
