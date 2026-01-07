/**
 * updateStreamImage.worker.js
 *
 * Worker to periodically update the streamImageUrl of active live streams
 * using the latest image URL buffered in Redis from ZegoCloud moderation callbacks.
 *
 * Runs every minute. For each active stream, fetches the latest image URL from Redis
 * and updates the streamImageUrl in the database if available.
 *
 * Follows system code standards and structure.
 */
import { getRedisClient } from '../libs/redisClient'
import Logger from '../libs/logger'
import dbModels from '../db/models'

const redis = getRedisClient()
const LiveStreamMetadata = dbModels.LiveStreamMetadata

/**
 * Main worker function to update stream images
 */
export async function updateStreamImages() {
  try {
    // Fetch all active live streams
    const activeStreams = await LiveStreamMetadata.findAll({
      where: { isLiveStreamActive: true },
      attributes: ['meetingId']
    })

    for (const stream of activeStreams) {
      const meetingId = stream.meetingId
      if (!meetingId) continue
      // Redis key for latest image
      const redisKey = `live_stream_image:${meetingId}`
      const latestImgUrl = await redis.get(redisKey)
      if (latestImgUrl) {
        // Update streamImageUrl in DB
        await LiveStreamMetadata.update(
          { streamImageUrl: latestImgUrl },
          { where: { meetingId } }
        )
        Logger.info('Updated streamImageUrl for meetingId', { meetingId, streamImageUrl: latestImgUrl })
      }
    }
  } catch (err) {
    Logger.error('Error in updateStreamImages worker', { error: err?.message || err })
  }
}

// If run directly, start interval
if (require.main === module) {
  setInterval(updateStreamImages, 60 * 1000)
  Logger.info('updateStreamImages worker started, running every 1 minute')
}
