import { minus } from 'number-precision'
import ServiceBase from '../../libs/serviceBase'
import Logger from '../../libs/logger'
import { sequelize } from '../../db/models'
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
 * Creates its own transaction since the parent transaction is already committed.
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
      }
    } = this.context

    const { streamerId, meetingId, betAmount, providerRoundId, provider, gameCode } = this.args

    // Guard: verify streamer has active casino game
    const liveStream = await LiveStreamModel.findOne({
      where: {
        userId: streamerId,
        meetingId,
        isLiveStreamActive: true,
        activeCasinoProvider: provider
      }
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
      }
    })

    if (existingRound) {
      Logger.info('BetBehind: Round already exists (idempotent skip)', { providerRoundId, provider })
      return { skipped: true, roundId: existingRound.id }
    }

    // Run all wallet mutations inside a fresh transaction
    const result = await sequelize.transaction(async (t) => {
      // Create the round record
      const round = await BetBehindRoundModel.create({
        streamerId,
        meetingId,
        provider,
        gameCode,
        providerRoundId,
        streamerBetAmount: betAmount,
        status: 'pending'
      }, { transaction: t })

      // Fetch all active bet-behind sessions for this streamer + meeting
      const activeSessions = await BetBehindSessionModel.findAll({
        where: {
          streamerId,
          meetingId,
          isActive: true
        },
        transaction: t
      })

      if (activeSessions.length === 0) {
        Logger.info('BetBehind: No active viewers, round created with no bets', { roundId: round.id })
        return { roundId: round.id, betCount: 0 }
      }

      let betCount = 0
      const autoOptedOutUserIds = []

      for (const session of activeSessions) {
        // Lock the viewer's wallet for atomic debit
        const viewerWallet = await WalletModel.findOne({
          where: { ownerId: session.userId, primary: true },
          lock: t.LOCK.UPDATE,
          transaction: t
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

        // Create bet record
        await BetBehindBetModel.create({
          roundId: round.id,
          sessionId: session.id,
          userId: session.userId,
          betAmount: viewerBetAmount,
          status: 'pending'
        }, { transaction: t })

        // Debit the viewer's wallet
        const newBalance = minus(parseFloat(viewerWallet.amount), viewerBetAmount)
        await viewerWallet.update({ amount: newBalance }, { transaction: t })

        // Emit wallet balance update to the viewer
        WalletEmitter.emitUserWalletBalance({ ...viewerWallet.toJSON(), amount: newBalance }, session.userId)

        betCount++

        // Increment rounds played and auto-opt-out if limit reached
        const newRoundsPlayed = (session.roundsPlayed || 0) + 1
        await session.update({ roundsPlayed: newRoundsPlayed }, { transaction: t })

        if (session.maxRounds !== null && newRoundsPlayed >= session.maxRounds) {
          await session.update({ isActive: false }, { transaction: t })
          autoOptedOutUserIds.push(session.userId)
        }
      }

      return { roundId: round.id, betCount, gameCode, provider, autoOptedOutUserIds }
    })

    // Broadcast round started to all viewers in the stream (after commit)
    BetBehindEmitter.emitRoundStarted(meetingId, {
      roundId: result.roundId,
      gameCode,
      provider,
      streamerBetAmount: betAmount,
      viewerCount: result.betCount
    })

    // Notify auto-opted-out viewers and update viewer count
    if (result.autoOptedOutUserIds?.length > 0) {
      for (const userId of result.autoOptedOutUserIds) {
        BetBehindEmitter.emitAutoOptedOut(meetingId, userId)
      }

      const activeCount = await BetBehindSessionModel.count({
        where: { streamerId, meetingId, isActive: true }
      })
      BetBehindEmitter.emitViewerLeft(meetingId, {
        activeViewerCount: activeCount
      })
    }

    return result
  }
}
