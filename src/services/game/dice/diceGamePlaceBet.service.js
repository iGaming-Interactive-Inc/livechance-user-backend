import axios from 'axios'
import config from '../../../configs/app.config'

import { minus, plus, times } from 'number-precision'
import APIError from '../../../errors/api.error'
import { generateServerSeedHash } from '../../../helpers/encryption.helpers'
import { getCachedData } from '../../../helpers/redis.helpers'
import ajv from '../../../libs/ajv'
import { BET_RESULT, DEFAULT_GAME_ID } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { calculateOdds } from '../../../utils/math.utils'
import { getServerSeedCacheKey } from '../../../utils/user.utils'
import CreateCreditTransactionService from '../common/createCreditTransaction.service'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import DiceGameGenerateResultService from './diceGameGenerateResult.service'
import DiceGameBetService from './diceGameGetBet.service'
import DiceGameEmitter from '../../../socket-resources/emitters/diceGame.emitter'
import HandleBonusWageringService from '../../bonus/handleBonusWagering.service'
import HandleMultiSourceWageringService from '../../wagering/handleMultiSourceWagering.service'
import sendSlackNotification from '../../betterStack/slackNotifier.service'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
import LeaderboardEmitter from '../../../socket-resources/emitters/leaderboardByGame.emitter'

const schema = {
  type: 'object',
  properties: {
    number: { $ref: '/diceGameBet.json#/properties/number' },
    rollOver: { $ref: '/diceGameBet.json#/properties/rollOver' },
    betAmount: { $ref: '/diceGameBet.json#/properties/betAmount' },
    currencyId: { $ref: '/wallet.json#/properties/currencyId' },
    clientSeed: { $ref: '/diceGameBet.json#/properties/clientSeed' },
    demo: { type: 'boolean' },
    demoAmount: { type: 'number' }
  },
  required: ['number', 'rollOver', 'clientSeed', 'betAmount', 'currencyId']
}

const constraints = ajv.compile(schema)

export default class DiceGamePlaceBetService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { number, rollOver, betAmount, clientSeed, currencyId, demo } = this.args
    let { demoAmount } = this.args

    if (demo) {
      if (number < 1 || number > 99) {
        this.addError('InvalidDiceNumberErrorType')
        return
      }

      if (!demoAmount) demoAmount = 3000
      if (+betAmount > +demoAmount) {
        return this.addError('NotEnoughBalanceErrorType', `walletAmount ${demoAmount}, betAmount ${betAmount}`)
      }

      const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.DICE.toString() }, this.context)).result
      const diceGameResult = await DiceGameGenerateResultService.execute({
        serverSeed: Math.random().toString(36).substring(2, 12),
        clientSeed
      })

      let winningAmount = 0
      let betResult = BET_RESULT.LOST
      const probability = rollOver ? (100 - number) / 101 : number / 101
      const odds = calculateOdds(gameSettings, 1 / probability)

      if ((rollOver && +diceGameResult.result > number) || (!rollOver && +diceGameResult.result < number)) {
        betResult = BET_RESULT.WON
        winningAmount = times(betAmount, odds)
      }

      let balance = minus(demoAmount, betAmount)
      if (betResult === BET_RESULT.WON) {
        balance = plus(balance, winningAmount)
      }

      return {
        number,
        winningNumber: diceGameResult.result,
        rollOver,
        betAmount: betAmount.toString(),
        currencyId,
        winningAmount: winningAmount.toString(),
        clientSeed,
        result: betResult,
        demo: true,
        demoAmount: balance,
        multiplier: odds
      }
    }

    const {
      dbModels: { User: UserModel, Wallet: WalletModel, Currency: CurrencyModel, DiceGameBet: DiceGameBetModel },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context

    if (number < 1 || number > 99) {
      this.addError('InvalidDiceNumberErrorType')
      return
    }

    const user = await UserModel.findOne({
      attributes: ['userName'],
      where: { id: userId },
      include: [{
        model: WalletModel,
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        as: 'wallets',
        where: { currencyId },
        include: [{ attributes: ['code'], model: CurrencyModel, as: 'currency' }]
      }],
      transaction: sequelizeTransaction
    })

    if (!user) {
      this.addError('NoWalletFoundErrorType', `no wallet found ${userId}`)
      return
    }

    const userWallet = user.wallets?.length ? user.wallets[0] : null

    if (userWallet.amount < betAmount) {
      this.addError('NotEnoughBalanceErrorType', `walletAmount ${userWallet.amount}, betAmount ${betAmount}`)
      return
    }

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.DICE.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxBetProfit = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]

    if (!minBetAmount || !maxBetAmount || !maxBetProfit) {
      this.addError('GameSettingNotFoundErrorType', `Missing bet limits for currency ${userWallet.currency.code}`)
      return
    }

    if (betAmount < +minBetAmount.amount || betAmount > +maxBetAmount.amount) {
      this.addError('BetAmountIsNotInLimitErrorType', `betAmount ${betAmount}`)
      return
    }

    const serverSeed = await getCachedData(getServerSeedCacheKey(userId, DEFAULT_GAME_ID.DICE))

    if (!serverSeed) {
      this.addError('ServerSeedNotFoundErrorType')
    }

    const diceGameResult = await DiceGameGenerateResultService.execute({ serverSeed, clientSeed })

    let winningAmount = 0
    let betResult = BET_RESULT.LOST
    const probability = rollOver ? (100 - number) / 101 : (number / 101)

    if ((rollOver && +diceGameResult.result > number) || (!rollOver && +diceGameResult.result < number)) {
      const odds = calculateOdds(gameSettings, 1 / probability)
      betResult = BET_RESULT.WON
      winningAmount = times(betAmount, odds)
      const profit = minus(winningAmount, betAmount)

      if (profit > +maxBetProfit.amount) {
        winningAmount = plus(betAmount, maxBetProfit.amount)
      }
      console.log('Winning Amount:', winningAmount)
      console.log('currencyId====', currencyId)
      console.log('currencyId === 1 && winningAmount >= 20:', currencyId === 1, winningAmount >= 20)
      if (+currencyId === 1 && winningAmount >= 20) {
        await sendSlackNotification(`${user.userName} won the amount LC${winningAmount} in the Dice`, 'activity')
      }
    }

    try {
      const diceGameBet = await DiceGameBetModel.create({
        userId,
        gameId: DEFAULT_GAME_ID.DICE,
        number,
        winningNumber: diceGameResult.result,
        rollOver,
        betAmount,
        currencyId,
        winningAmount,
        currentGameSettings: JSON.stringify({
          minOdd: gameSettings.minOdd,
          maxOdd: gameSettings.maxOdd,
          houseEdge: gameSettings.houseEdge
        }),
        clientSeed,
        serverSeed,
        result: betResult
      }, {
        include: { model: UserModel, as: 'user' },
        transaction: sequelizeTransaction
      })

      const isPaymentMethodBonus = false

      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })

      userWallet.amount = minus(userWallet.amount, betAmount)

      // Import the new service at the top of this file
      const UpdateWalletSourceBalancesService = (await import('../../wagering/updateWalletSourceBalances.service.js')).default

      // Update wallet source balances - deduct bet amount
      await UpdateWalletSourceBalancesService.execute({
        userId,
        userWalletId: userWallet.id,
        changeAmount: betAmount,
        changeType: 'bet'
      }, this.context)

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)
      // const liveWinPayload = null

      if (betResult === BET_RESULT.WON) {
        userWallet.amount = plus(userWallet.amount, winningAmount)

        // Update wallet source balances - add winning amount
        await UpdateWalletSourceBalancesService.execute({
          userId,
          userWalletId: userWallet.id,
          changeAmount: winningAmount,
          changeType: 'win'
        }, this.context)

        const bet = await DiceGameBetService.execute({ betId: diceGameBet.id }, this.context)
        DiceGameEmitter.emitDiceGamePlacedBets(bet.result)

        const leaderboardPayload = {
          id: diceGameBet.id,
          userId: userId,
          userName: user.userName,
          gameId: DEFAULT_GAME_ID.DICE,
          gameName: 'Dice',
          betAmount: betAmount.toString(),
          winningAmount: winningAmount.toString(),
          createdAt: new Date().toISOString(),
          currencyId: currencyId
        }
        LeaderboardEmitter.emitLeaderboard({
          gameId: DEFAULT_GAME_ID.DICE,
          leaderboard: leaderboardPayload
        })

        const liveWinPayload = {
          game: 'Dice',
          userName: user.userName,
          amount: winningAmount.toString(),
          currency: userWallet.currency.code,
          createdAt: new Date().toISOString(),
          userId: userId,
          currencyId: currencyId
        }
        await LiveWinsEmitter.emitLiveWins(liveWinPayload)
      }

      // This code here is responsible to send XP calculation job to the XP queue
      // -------------------- XP JOB ENQUEUE SECTION --------------------
      try {
        // XP Calculation Inputs
        const xpPayload = {
          userId,
          betId: diceGameBet.id,
          game: 'Dice',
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

        console.log('📊 Sending XP job payload:', xpPayload)

        await axios.post(`${config.get('game_engine_url')}/api/v1/xp/calculate`, xpPayload, {
          timeout: 5000 // prevent hanging
        })
      } catch (xpError) {
        console.error('❌ Failed to enqueue XP calculation job:', xpError.message)
        // Do not rethrow — XP queue failure should never block bet placement
      }

      // End of XP calculation job code

      await userWallet.save({ transaction: sequelizeTransaction })

      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      const debitTransaction = await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.DICE,
        userWallet,
        betData: diceGameBet,
        isPaymentMethodBonus
      }, this.context)

      await CreateCreditTransactionService.execute({
        gameId: DEFAULT_GAME_ID.DICE,
        userWallet,
        betData: diceGameBet,
        debitTransaction
      }, this.context)

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      const { serverSeedHash: nextServerSeedHash } = await generateServerSeedHash(userId, DEFAULT_GAME_ID.DICE)

      const diceGameSettings = JSON.parse(diceGameBet.currentGameSettings)
      const multiplier = calculateOdds(diceGameSettings, 1 / probability)

      return { ...diceGameBet.dataValues, nextServerSeedHash, multiplier }
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
