import axios from 'axios'
import { minus, plus, times } from 'number-precision'
import config from '../../../configs/app.config'
import APIError from '../../../errors/api.error'
import { generateServerSeedHash } from '../../../helpers/encryption.helpers'
import { getCachedData } from '../../../helpers/redis.helpers'
import { BET_RESULT, DEFAULT_GAME_ID, ROULETTE_ACCEPTED_BET_TYPES, TRANSACTION_STATUS } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import RouletteGameEmitter from '../../../socket-resources/emitters/rouletteGame.emitter'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { getServerSeedCacheKey } from '../../../utils/user.utils'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import RouletteGameGenerateResult from './rouletteGameGenerateResult.service'
import RouletteGameBetsService from './roulleteGameGetBets.service'
import { ROULETTE_BETS, ROULETTE_BET_TYPES, ROULETTE_PAYOUTS } from '../../../utils/roulette.utils'
import HandleBonusWageringService from '../../bonus/handleBonusWagering.service'
import HandleMultiSourceWageringService from '../../wagering/handleMultiSourceWagering.service'
import sendSlackNotification from '../../betterStack/slackNotifier.service'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
import LeaderboardEmitter from '../../../socket-resources/emitters/leaderboardByGame.emitter'

/**
 *
 *
 * @export
 * @class RouletteGamePlaceBetService
 * @extends {ServiceBase}
 */
export default class RouletteGamePlaceBetService extends ServiceBase {
  async run () {
    const { betDetails, clientSeed, currencyId } = this.args

    const {
      dbModels: {
        User: UserModel,
        Currency: CurrencyModel,
        RouletteGameBet: RouletteGameBetModel,
        Transaction: TransactionModel,
        Wallet: WalletModel
      },
      sequelizeTransaction,
      auth: {
        id: userId
      }
    } = this.context

    // Fetching user details
    const user = await UserModel.findOne({
      where: {
        id: userId
      },
      transaction: sequelizeTransaction
    })

    // Validations
    if (!user) {
      this.addError('NoUserFoundErrorType', `no user found ${userId}`)
      return
    }

    betDetails.forEach((bet) => {
      if (!ROULETTE_ACCEPTED_BET_TYPES.includes(bet.betType)) {
        return this.addError('InvalidRouletteBetTypeErrorType')
      }
    })

    const userWallet = await WalletModel.findOne({
      where: { ownerId: userId, currencyId },
      include: [{
        model: CurrencyModel,
        as: 'currency'
      }],
      lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
      transaction: sequelizeTransaction
    })
    const { currency } = userWallet
    const { code: currencyCode } = currency
    const transaction = await TransactionModel.findOne({
      where: {
        actioneeId: userId,
        status: TRANSACTION_STATUS.FAILED
      }
    })

    if (transaction) {
      return this.addError('BlockedTransactionErrorType')
    }

    const correspondingWinResults = betDetails.map(bet => ROULETTE_BETS[bet.betType](bet.typeDetail))

    const hasNulls = correspondingWinResults.some(function (value) { return value === null })

    if (hasNulls) {
      this.addError('RouletteBetDetailsErrorType')
      return
    }

    // Total Bet Amount of all bets

    const betAmount = betDetails.reduce((acc, cv) => plus(acc, cv.amount), 0)
    if (userWallet.amount < +betAmount) {
      this.addError('NotEnoughBalanceErrorType', `not enough balance walletAmount ${userWallet.amount} betAmount ${betAmount}`)
      return
    }

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ROULETTE.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === currencyCode)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === currencyCode)[0]
    const maxBetProfit = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === currencyCode)[0]

    if (betAmount < +minBetAmount.amount || betAmount > +maxBetAmount.amount) {
      this.addError('BetAmountIsNotInLimitErrorType', `beAmount ${betAmount}`)
      return
    }

    const serverSeed = await getCachedData(getServerSeedCacheKey(user.id, DEFAULT_GAME_ID.ROULETTE))

    if (!serverSeed) {
      this.addError('ServerSeedNotFoundErrorType')
    }

    const rouletteGameResult = await RouletteGameGenerateResult.run({ serverSeed, clientSeed })

    let winningAmount = 0
    let betResult = BET_RESULT.LOST

    const dbBetDetails = []

    betDetails.forEach((bet, idx) => {
      const includes = correspondingWinResults[idx].includes(rouletteGameResult)
      dbBetDetails.push({
        ...bet,
        betType: ROULETTE_BET_TYPES[bet.betType]
      })
      if (includes) {
        winningAmount = plus(winningAmount, times(bet.amount, ROULETTE_PAYOUTS[bet.betType]))
      }
    })

    if (winningAmount > 0) {
      betResult = BET_RESULT.WON
      const profit = minus(winningAmount, betAmount)

      if (profit > maxBetProfit.amount) {
        winningAmount = plus(betAmount, maxBetProfit.amount)
      }
    }

    const { minOdd, maxOdd, houseEdge } = gameSettings

    // create debit transaction
    try {
      const rouletteGameBet = await RouletteGameBetModel.create({
        userId: userId,
        gameId: DEFAULT_GAME_ID.ROULETTE,
        betDetails: dbBetDetails,
        winningNumber: rouletteGameResult,
        currencyId,
        betAmount,
        winningAmount,
        clientSeed: clientSeed,
        serverSeed,
        result: betResult,
        currentGameSettings: JSON.stringify({ minOdd, maxOdd, houseEdge })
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
      //   userWallet.nonCashAmount = minus(userWallet.nonCashAmount, betAmount)
      //   WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      //   if (betResult === BET_RESULT.WON) {
      //     userWallet.nonCashAmount = plus(userWallet.nonCashAmount, winningAmount)
      //     const bet = await RouletteGameBetsService.execute({ betId: rouletteGameBet.id }, this.context)
      //     RouletteGameEmitter.emitRouletteGamePlacedBets(bet.result)
      //   }
      // } else {
      userWallet.amount = minus(userWallet.amount, betAmount)
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      if (betResult === BET_RESULT.WON) {
        userWallet.amount = plus(userWallet.amount, winningAmount)
        const bet = await RouletteGameBetsService.execute({ betId: rouletteGameBet.id }, this.context)
        RouletteGameEmitter.emitRouletteGamePlacedBets(bet.result)

        const liveWinPayload = {
          game: 'Roulette',
          userName: user.userName,
          amount: winningAmount.toString(),
          currency: userWallet.currency.code,
          createdAt: new Date().toISOString(),
          userId: userId,
          currencyId: currencyId
        }
        await LiveWinsEmitter.emitLiveWins(liveWinPayload)

        const leaderboardPayload = {
          id: rouletteGameBet.id,
          userId,
          userName: user.userName,
          gameId: DEFAULT_GAME_ID.ROULETTE,
          gameName: 'Roulette',
          betAmount: betAmount.toString(),
          winningAmount: winningAmount.toString(),
          createdAt: rouletteGameBet.createdAt.toISOString(),
          currencyId
        }

        LeaderboardEmitter.emitLeaderboard({
          gameId: DEFAULT_GAME_ID.ROULETTE,
          leaderboard: leaderboardPayload
        })
      }
      // }
      await userWallet.save({ transaction: sequelizeTransaction })
      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      const debitTransaction = await CreateDebitTransactionService.run({
        betData: rouletteGameBet,
        gameId: DEFAULT_GAME_ID.ROULETTE,
        userWallet,
        isPaymentMethodBonus
      }, this.context)

      let creditTransaction

      try {
        creditTransaction = await CreateCreditTransactionService.run({
          gameId: DEFAULT_GAME_ID.ROULETTE,
          betData: rouletteGameBet,
          userWallet,
          debitTransaction
        }, this.context)
      } catch (error) {
        await creditTransaction?.set({
          status: TRANSACTION_STATUS.FAILED
        })
      } finally {
        await creditTransaction?.save({ transaction: sequelizeTransaction })
        await rouletteGameBet?.save({ transaction: sequelizeTransaction })
        await sequelizeTransaction?.commit()
      }
      const { serverSeedHash: nextServerSeedHash } = await generateServerSeedHash(userId, DEFAULT_GAME_ID.ROULETTE)

      rouletteGameBet.nextServerSeedHash = nextServerSeedHash

      rouletteGameBet.nextServerSeedHash = nextServerSeedHash

      if (+currencyId === 1 && winningAmount >= 5) {
        // slack call kardo
        await sendSlackNotification(`${user.userName} won the amount LC${winningAmount} in Roulette`, 'activity')
      }

      // This code here is responsible to send XP calculation job to the XP queue
      // -------------------- XP JOB ENQUEUE SECTION --------------------
      try {
        // XP Calculation Inputs
        const xpPayload = {
          userId,
          betId: rouletteGameBet.id,
          game: 'Roulette',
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

      return { ...rouletteGameBet.dataValues, betDetails, nextServerSeedHash }
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
