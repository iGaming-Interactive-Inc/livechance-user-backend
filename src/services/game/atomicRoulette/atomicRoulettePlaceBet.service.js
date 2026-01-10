import axios from 'axios'
import config from '../../../configs/app.config'

import { minus } from 'number-precision'
import APIError from '../../../errors/api.error'
import ajv from '../../../libs/ajv'
import { ATOMIC_ROULETTE_BET_TYPES, BET_RESULT, DEFAULT_GAME_ID, ROULETTE_GAME_STATE } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { ROULETTE_BET_TYPES } from '../../../utils/atomicRoulette.utils'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import HandleBonusWageringService from '../../bonus/handleBonusWagering.service'
import HandleMultiSourceWageringService from '../../wagering/handleMultiSourceWagering.service'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
const constraints = ajv.compile({
  type: 'object',
  properties: {
    betDetails: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          amount: { type: 'number' },
          betNumber: { type: 'number' },
          betType: { enum: Object.values(ROULETTE_BET_TYPES) }
        },
        required: ['amount', 'betType', 'betNumber']
      }
    },
    currencyId: { type: 'string' },
    hostId: { type: 'string' },
    meetingId: { type: 'string' },
    clientSeed: { type: 'string' }
  },
  required: ['betDetails', 'currencyId', 'hostId', 'meetingId', 'clientSeed']
})

/**
 *
 *
 * @export
 * @class AtomicRoulettePlaceBetService
 * @extends {ServiceBase}
 */
export default class AtomicRoulettePlaceBetService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { betDetails, currencyId, hostId, meetingId, clientSeed } = this.args
    const {
      dbModels: { User: UserModel, Wallet: WalletModel, Currency: CurrencyModel, AtomicRouletteBet: AtomicRouletteBetModel, AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context

    // Validate client seed
    if (!clientSeed || clientSeed.length < 1) {
      return this.addError('InvalidClientSeedErrorType', 'Client seed is required for provable fairness')
    }

    const user = await UserModel.findOne({
      attributes: ['userName'],
      where: { id: userId },
      include: [{
        model: WalletModel,
        as: 'wallets',
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        where: { currencyId },
        include: [{
          attributes: ['code'],
          model: CurrencyModel,
          as: 'currency'
        }]
      }],
      transaction: sequelizeTransaction
    })
    console.log(`user: ${JSON.stringify(user)}`)
    if (!user) return this.addError('NoWalletFoundErrorType')

    const userWallet = user.wallets?.length ? user.wallets[0] : null
    console.log(`userWallet: ${JSON.stringify(userWallet)}`)

    const betAmount = betDetails.reduce((totalBetAmount, betDetail) => totalBetAmount + betDetail.amount, 0)

    if (userWallet.amount < +betAmount) return this.addError('NotEnoughBalanceErrorType', 'User does not have enough balance to place this bet')

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxProfitAmount = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    if (+betAmount < +minBetAmount.amount) return this.addError('BetAmountBelowMinimumRangeErrorType', 'Bet Amount is below minimum range')
    if (+betAmount > +maxBetAmount.amount) return this.addError('BetAmountExceedsMaximumRangeErrorType', 'Bet Amount exceeds maximum range')

    const currentRound = await AtomicRouletteRoundDetailModel.findOne({
      where: { roundState: ROULETTE_GAME_STATE.STARTED, userId: hostId },
      include: [{
        model: AtomicRouletteBetModel,
        as: 'bets',
        where: {
          userId,
          result: BET_RESULT.PENDING,
          betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET
        },
        required: false
      }],
      order: [['id', 'DESC']],
      transaction: sequelizeTransaction
    })
    if (!currentRound) return this.addError('NoRoundRunningErrorType', 'No active round is running to place bet')

    const alreadyPlacedBets = currentRound.bets
    if (alreadyPlacedBets && alreadyPlacedBets.length) return alreadyPlacedBets[0]

    try {
      const atomicRouletteGameBet = await AtomicRouletteBetModel.create({
        roundId: currentRound.roundId,
        gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
        userId,
        betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET,
        betDetails,
        betAmount,
        currencyId,
        meetingId,
        clientSeed, // Store client seed for provable fairness
        serverSeed: currentRound.serverSeed, // Store server seed from round
        nonce: 0, // First bet in sequence
        currentGameSettings: {
          gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
          minBet: minBetAmount.amount,
          maxBet: maxBetAmount.amount,
          maxProfit: maxProfitAmount.amount
        }
      }, { transaction: sequelizeTransaction })

      const isPaymentMethodBonus = false
      // Updating user wallet
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
      // deduct from nonCashAmount first
      // if (userWallet.nonCashAmount >= betAmount) {
      //   isPaymentMethodBonus = true
      //   userWallet.nonCashAmount = minus(userWallet.nonCashAmount, betAmount)
      // } else {
      userWallet.amount = minus(userWallet.amount, betAmount)
      // }
      await userWallet.save({ transaction: sequelizeTransaction })

      await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
        userWallet,
        betData: atomicRouletteGameBet,
        isPaymentMethodBonus
      }, this.context)

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      // Track wagering in OLD system (UserBonus) - for backward compatibility
      await HandleBonusWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      // Track wagering in NEW system (WalletSource) - for redemption module
      await HandleMultiSourceWageringService.execute({ userId, userWalletId: userWallet.id, betAmount: +betAmount }, this.context)

      if (atomicRouletteGameBet.result === BET_RESULT.WON) {
        const liveWinPayload = {
          game: 'AtomicRoulette',
          userName: user.userName,
          winningAmount: atomicRouletteGameBet.winningAmount.toString(),
          currency: userWallet.currency.code,
          // createdAt: new Date().toISOString(),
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
          betId: atomicRouletteGameBet.id,
          game: 'AtomicRoulette',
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

      return atomicRouletteGameBet
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
