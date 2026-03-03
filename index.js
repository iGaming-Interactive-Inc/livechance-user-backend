import { createServer } from 'http'
import config from './src/configs/app.config'
import './src/json-schemas'
import gracefulShutDown from './src/libs/gracefulShutDown'
import Logger from './src/libs/logger'
import app from './src/rest-resources'
import socketServer from './src/socket-resources'
import db from './src/db/models'
import { getCachedData, removeData } from './src/helpers/redis.helpers'
import refundPendingRound from './src/services/betBehind/refundPendingRound'

const httpServer = createServer(app)
socketServer.attach(httpServer)

// Stale round sweep: refund pending rounds where the streamer has been offline > 5 min.
// Catches cases where the disconnect handler's setTimeout was lost (e.g., server restart).
const SWEEP_INTERVAL = 5 * 60 * 1000 // 5 minutes
const OFFLINE_THRESHOLD = 5 * 60 * 1000 // 5 minutes

setInterval(async () => {
  try {
    const { BetBehindRound } = db
    const pendingRounds = await BetBehindRound.findAll({
      where: { status: 'pending' }
    })

    for (const round of pendingRounds) {
      const offlineSince = await getCachedData(`bb:streamer-offline:${round.streamerId}:${round.meetingId}`)
      if (!offlineSince) continue

      const offlineDuration = Date.now() - parseInt(offlineSince, 10)
      if (offlineDuration < OFFLINE_THRESHOLD) continue

      try {
        const result = await refundPendingRound(round.id)
        if (result.refunded) {
          Logger.info('BetBehind: Stale sweep refunded round', {
            roundId: round.id, meetingId: round.meetingId, refundedBets: result.betCount
          })
        }
        await removeData(`bb:streamer-offline:${round.streamerId}:${round.meetingId}`)
      } catch (err) {
        Logger.error('BetBehind: Stale sweep refund failed', {
          roundId: round.id, error: err.message
        })
      }
    }
  } catch (error) {
    Logger.error('BetBehind: Stale round sweep error', { error: error.message })
  }
}, SWEEP_INTERVAL)

httpServer.listen({ port: config.get('port') }, () => {
  Logger.info('Server Started', { message: `Listening On ${config.get('port')}` })
})

process.on('SIGTERM', gracefulShutDown)
process.on('SIGINT', gracefulShutDown)
process.on('SIGUSR2', gracefulShutDown)
