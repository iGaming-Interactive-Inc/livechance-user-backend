import { minus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import Logger from '../../libs/logger'
import BetBehindEmitter from '../../socket-resources/emitters/betBehind.emitter'
import WalletEmitter from '../../socket-resources/emitters/wallet.emitter'

/**
 * Process Streamer Bet — Core Bet-Behind Service
 *
 * Fires when Tequity wallet callback detects a withdraw (bet) from a streamer
 * who has an active casino game on a live stream. Debits all opted-in viewers'
 * wallets at their chosen bet amounts.
 *
 * Called fire-and-forget from tequityTransaction.service.js afterCommit hook.
 *
 * @export
 * @class ProcessStreamerBetService
 * @extends {ServiceBase}
 */
export default class ProcessStreamerBetService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        LiveStreamMetadata: LiveStreamModel,
        BetBehindSession: BetBehindSessionModel,
        BetBehindRound: BetBehindRoundModel,
        BetBehindBet: BetBehindBetModel,
        Wallet: WalletModel
      },
      sequelizeTransaction
    } = this.context

    const { streamerId, meetingId, betAmount, providerRoundId, provider, gameCode } = this.args

    // Guard: verify streamer has active casino game
    const liveStream = await LiveStreamModel.findOne({
      where: {
        userId: streamerId,
        meetingId,
        isLiveStreamActive: true,
        activeCasinoProvider: provider
      },
      transaction: sequelizeTransaction
    })

    if (!liveStream) {
      Logger.info('BetBehind: Streamer has no active casino game, skipping', { streamerId, meetingId })
      return { skipped: true }
    }

    // Idempotency: skip if round already exists for this provider_round_id + provider
    const existingRound = await BetBehindRoundModel.findOne({
      where: {
        streamerId,
        providerRoundId,
        provider
      },
      transaction: sequelizeTransaction
    })

    if (existingRound) {
      Logger.info('BetBehind: Round already exists (idempotent skip)', { providerRoundId, provider })
      return { skipped: true, roundId: existingRound.id }
    }

    // Create the round record
    const round = await BetBehindRoundModel.create({
      streamerId,
      meetingId,
      provider,
      gameCode,
      providerRoundId,
      streamerBetAmount: betAmount,
      status: 'pending'
    }, { transaction: sequelizeTransaction })

    // Fetch all active bet-behind sessions for this streamer + meeting
    const activeSessions = await BetBehindSessionModel.findAll({
      where: {
        streamerId,
        meetingId,
        isActive: true
      },
      transaction: sequelizeTransaction
    })

    if (activeSessions.length === 0) {
      Logger.info('BetBehind: No active viewers, round created with no bets', { roundId: round.id })
      BetBehindEmitter.emitRoundStarted(meetingId, {
        roundId: round.id,
        gameCode,
        provider,
        streamerBetAmount: betAmount,
        viewerCount: 0
      })
      return { roundId: round.id, betCount: 0 }
    }

    let betCount = 0

    for (const session of activeSessions) {
      // Lock the viewer's wallet for atomic debit
      const viewerWallet = await WalletModel.findOne({
        where: { ownerId: session.userId, primary: true },
        lock: { level: sequelizeTransaction.LOCK.UPDATE, of: WalletModel },
        transaction: sequelizeTransaction
      })

      if (!viewerWallet) {
        Logger.info('BetBehind: Viewer wallet not found, skipping', { userId: session.userId })
        continue
      }

      const viewerBetAmount = parseFloat(session.betAmount)

      // Check sufficient balance
      if (parseFloat(viewerWallet.amount) < viewerBetAmount) {
        Logger.info('BetBehind: Insufficient funds for viewer', { userId: session.userId, balance: viewerWallet.amount, betAmount: viewerBetAmount })
        BetBehindEmitter.emitInsufficientFunds(meetingId, session.userId)
        continue
      }

      // Create bet record FIRST so we have a record before touching the wallet.
      // If the debit fails below, the whole transaction rolls back (including this row).
      const bet = await BetBehindBetModel.create({
        roundId: round.id,
        sessionId: session.id,
        userId: session.userId,
        betAmount: viewerBetAmount,
        status: 'pending'
      }, { transaction: sequelizeTransaction })

      // Debit the viewer's wallet
      const newBalance = minus(parseFloat(viewerWallet.amount), viewerBetAmount)
      await viewerWallet.update({ amount: newBalance }, { transaction: sequelizeTransaction })

      // Update wallet sources for wagering tracking
      const UpdateWalletSourceBalancesService = (await import('../wagering/updateWalletSourceBalances.service.js')).default
      await UpdateWalletSourceBalancesService.execute({
        userId: session.userId,
        userWalletId: viewerWallet.id,
        changeAmount: viewerBetAmount,
        changeType: 'bet'
      }, this.context)

      // Emit wallet balance update to the viewer
      WalletEmitter.emitUserWalletBalance(viewerWallet?.toJSON(), session.userId)

      betCount++
    }

    // Broadcast round started to all viewers in the stream
    BetBehindEmitter.emitRoundStarted(meetingId, {
      roundId: round.id,
      gameCode,
      provider,
      streamerBetAmount: betAmount,
      viewerCount: betCount
    })

    return { roundId: round.id, betCount }
  }
}
