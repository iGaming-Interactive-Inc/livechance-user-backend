import { minus } from 'number-precision'
import APIError from '../../../errors/api.error'
import ajv from '../../../libs/ajv'
import { ATOMIC_ROULETTE_BET_TYPES, BET_RESULT, DEFAULT_GAME_ID, ROULETTE_GAME_STATE } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import HostWalletEmitter from '../../../socket-resources/emitters/hostWallet.emitter'
import LiveWinsEmitter from '../../../socket-resources/emitters/liveWinBet.emitter'
import { ROULETTE_BET_TYPES } from '../../../utils/atomicRoulette.utils'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import HandleMultiSourceWageringService from '../../wagering/handleMultiSourceWagering.service'
import axios from 'axios'
import config from '../../../configs/app.config'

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
    meetingId: { type: 'string' },
    isCreatorMode: { type: 'boolean' },
    clientSeed: { type: 'string' }
  },
  required: ['betDetails', 'currencyId', 'meetingId', 'clientSeed']
})

export default class AtomicRulettePlaceHostBetService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { betDetails, currencyId, meetingId, isCreatorMode, clientSeed } = this.args
    const {
      dbModels: { User: UserModel, Wallet: WalletModel, Currency: CurrencyModel, AtomicRouletteBet: AtomicRouletteBetModel, AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel },
      auth: { id: hostId },
      sequelizeTransaction
    } = this.context

     // Validate client seed
    if (!clientSeed || clientSeed.length < 1) {
      return this.addError('InvalidClientSeedErrorType', 'Client seed is required for provable fairness')
    }

    const host = await UserModel.findOne({
      attributes: ['userName'],
      where: { id: hostId },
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
    if (!host) return this.addError('NoWalletFoundErrorType')

    const hostWallet = host.wallets?.length ? host.wallets[0] : null

    const betAmount = betDetails.reduce((totalBetAmount, betDetail) => totalBetAmount + betDetail.amount, 0)

    // Skip wallet balance check if in creator mode
    if (!isCreatorMode && hostWallet.amount < +betAmount) return this.addError('NotEnoughBalanceErrorType')

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === hostWallet.currency.code)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === hostWallet.currency.code)[0]
    const maxProfitAmount = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === hostWallet.currency.code)[0]

    if (+betAmount < +minBetAmount.amount) return this.addError('BetAmountBelowMinimumRangeErrorType')
    if (+betAmount > +maxBetAmount.amount) return this.addError('BetAmountExceedsMaximumRangeErrorType')

    const currentRound = await AtomicRouletteRoundDetailModel.findOne({
      where: { roundState: ROULETTE_GAME_STATE.STARTED, userId: hostId },
      include: [{
        model: AtomicRouletteBetModel,
        as: 'bets',
        where: {
          userId: hostId,
          result: BET_RESULT.PENDING,
          betType: ATOMIC_ROULETTE_BET_TYPES.HOST_BET
        },
        required: false
      }],
      order: [['id', 'DESC']],
      transaction: sequelizeTransaction
    })
    if (!currentRound) return this.addError('NoRoundRunningErrorType')

    const alreadyPlacedBets = currentRound.bets
    if (alreadyPlacedBets && alreadyPlacedBets.length) return alreadyPlacedBets[0]

    try {
      const atomicRouletteGameBet = await AtomicRouletteBetModel.create({
        roundId: currentRound.roundId,
        gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
        userId: hostId,
        betType: isCreatorMode ? ATOMIC_ROULETTE_BET_TYPES.HOST_BET_CREATOR_MODE : ATOMIC_ROULETTE_BET_TYPES.HOST_BET,
        betDetails,
        betAmount,
        currencyId,
        clientSeed, // Store client seed for provable fairness
        serverSeed: currentRound.serverSeed, // Store server seed from round
        nonce: 0, // First bet in sequence
        currentGameSettings: {
          gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
          minBet: minBetAmount.amount,
          maxBet: maxBetAmount.amount,
          maxProfit: maxProfitAmount.amount
        },
        meetingId
      }, { transaction: sequelizeTransaction })
      const isPaymentMethodBonus = false

      // Skip wallet operations if in creator mode
      if (!isCreatorMode) {
        // Updating user wallet
        await hostWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
        hostWallet.amount = minus(hostWallet.amount, betAmount)
        await hostWallet.save({ transaction: sequelizeTransaction })
      }

      await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
        userWallet: hostWallet,
        betData: atomicRouletteGameBet.toJSON(),
        isPaymentMethodBonus,
        isCreatorMode
      }, this.context)

      // Skip wallet balance emit if in creator mode
      if (!isCreatorMode) {
        HostWalletEmitter.emitHostWalletBalance(hostWallet?.toJSON(), hostWallet.ownerId)
        await HandleMultiSourceWageringService.execute({ userId: hostId, userWalletId: hostWallet.id, betAmount: +betAmount }, this.context)
      }
      if (atomicRouletteGameBet.result === BET_RESULT.WON) {
        const liveWinPayload = {
          game: 'AtomicRoulette',
          userName: host.userName,
          winningAmount: atomicRouletteGameBet.winningAmount.toString(),
          currency: hostWallet.currency.code,
          userId: hostId,
          currencyId
        }
        await LiveWinsEmitter.emitLiveWins(liveWinPayload)
      }

      if (!isCreatorMode) {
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

      }

      return atomicRouletteGameBet
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
