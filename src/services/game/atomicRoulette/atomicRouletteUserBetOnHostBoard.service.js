import APIError from '../../../errors/api.error'
import ajv from '../../../libs/ajv'
import { ATOMIC_ROULETTE_BET_TYPES, BET_RESULT, DEFAULT_GAME_ID, REMARK, ROULETTE_GAME_STATE, TRANSACTION_TYPES, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import WalletEmitter from '../../../socket-resources/emitters/wallet.emitter'
import { ROULETTE_BET_TYPES } from '../../../utils/atomicRoulette.utils'
import CreateDebitTransactionService from '../common/createDebitTransaction.service'
import GameSettingsService from '../common/gameSettings.service'
import { minus } from 'number-precision'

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
    hostId: { type: 'string' }
  },
  required: ['betDetails', 'currencyId', 'hostId']
})

export default class AtomicRouletteUserBetOnHostBoardService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { hostId, betDetails, currencyId } = this.args

    const {
      dbModels: {
        Host: HostModel,
        Wallet: WalletModel,
        Currency: CurrencyModel,
        User: UserModel,
        AtomicRouletteBet: AtomicRouletteBetModel,
        AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const host = await HostModel.findOne({ where: { id: hostId }, transaction: sequelizeTransaction })
    if (!host) return this.addError('InvalidHostErrorType')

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

    if (!user) return this.addError('NoWalletFoundErrorType')

    const userWallet = user.wallets?.length ? user.wallets[0] : null

    const betAmount = betDetails.reduce((totalBetAmount, betDetail) => totalBetAmount + betDetail.amount, 0)

    if (userWallet.amount < +betAmount) return this.addError('NotEnoughBalanceErrorType')

    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE.toString() }, this.context)).result
    const minBetAmount = gameSettings.minBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxBetAmount = gameSettings.maxBet.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    const maxProfitAmount = gameSettings.maxProfit.filter(gameSetting => gameSetting.coinName === userWallet.currency.code)[0]
    if (+betAmount < +minBetAmount.amount) return this.addError('BetAmountBelowMinimumRangeErrorType')
    if (+betAmount > +maxBetAmount.amount) return this.addError('BetAmountExceedsMaximumRangeErrorType')

    const currentRound = await AtomicRouletteRoundDetailModel.findOne({
      where: { roundState: ROULETTE_GAME_STATE.STARTED, hostId },
      include: [
        {
          model: AtomicRouletteBetModel,
          as: 'bets',
          where: {
            actioneeId: userId,
            result: BET_RESULT.PENDING,
            actioneeType: USER_TYPES.USER,
            betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET_ON_HOST_BOARD
          },
          required: false
        }
      ],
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
        actioneeId: userId,
        actioneeType: USER_TYPES.USER,
        betType: ATOMIC_ROULETTE_BET_TYPES.USER_BET_ON_HOST_BOARD,
        betDetails,
        betAmount,
        currencyId,
        currentGameSettings: {
          gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
          minBet: minBetAmount.amount,
          maxBet: maxBetAmount.amount,
          maxProfit: maxProfitAmount.amount
        }
      }, { transaction: sequelizeTransaction })

      // Updating user wallet
      await userWallet.reload({ lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel }, transaction: sequelizeTransaction })
      userWallet.amount = minus(userWallet.amount, betAmount)
      await userWallet.save({ transaction: sequelizeTransaction })

      atomicRouletteGameBet.transactionType = TRANSACTION_TYPES.USER_BET_ON_HOST_BOARD
      await CreateDebitTransactionService.execute({
        gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE,
        userWallet,
        betData: atomicRouletteGameBet,
        isPaymentMethodBonus: false,
        specialRemark: REMARK.USER_BET_ON_HOST_BOARD
      }, this.context)

      WalletEmitter.emitUserWalletBalance(userWallet?.toJSON(), userWallet.ownerId)

      return atomicRouletteGameBet
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
