import ServiceBase from '../../libs/serviceBase'
import Logger from '../../libs/logger'
import axios from 'axios'
import redisClientObj from '../../libs/redisClient'

/**
 * ProcessModerationCallbackService
 *
 * Service responsible for processing incoming webhook callbacks from ZegoCloud
 * moderation API. This service:
 * - Parses and normalizes the incoming payload
 * - Validates and maps the payload to local DB models
 * - Persists detected violations to `ZegoModerationViolation` model
 * - Updates the moderation task status in `ZegoContentModeration` model
 * - Sends optional Slack notifications for violations
 *
 * Context expectations (available via `this.context`):
 * - dbModels: { ZegoContentModeration, ZegoModerationViolation, LiveStreamMetadata }
 * - sequelizeTransaction: optional transaction to use for DB writes
 *
 * Args expectations (available via `this.args`):
 * - payload: incoming webhook body (object or JSON string)
 * - signature: optional signature for validation (not validated here)
 * - rawBody: optional raw request body (for signature checks)
 *
 * Return: Promise resolving to an object describing processing results
 */
export default class ProcessModerationCallbackService extends ServiceBase {
  normalizeSegmentTimestamp(auxInfo) {
    if (!auxInfo) return null
    const { ProcessFinishTime, ProcessEndTime, ImgTime } = auxInfo
    if (Number.isFinite(ProcessFinishTime)) return Math.floor(ProcessFinishTime / 1000)
    if (Number.isFinite(ProcessEndTime)) return Math.floor(ProcessEndTime / 1000)
    if (Number.isFinite(ImgTime)) return Math.floor(ImgTime / 1000)
    if (typeof ImgTime === 'string') {
      const normalized = ImgTime.includes('T') ? ImgTime : ImgTime.replace(' ', 'T')
      const parsed = Date.parse(normalized)
      if (!Number.isNaN(parsed)) return Math.floor(parsed / 1000)
    }
    return null
  }
  /**
   * Run the callback processing flow
   *
   * @returns {Promise<{taskId: string|null, violationsDetected: number, violations: Array}>}
   */
  async run() {
    // Parse payload and event type
    let incoming = this.args?.payload || {}
    if (typeof incoming === 'string') {
      try {
        incoming = JSON.parse(incoming)
      } catch (e) {
        Logger.warn('Unable to parse payload string, using raw string', { error: e?.message || e })
        incoming = {}
      }
    }
    const eventType = incoming.Event || null
    const code = incoming.Code
    const taskId = incoming.TaskId || null
    const detail = incoming.Detail || {}
    const auxInfo = incoming.AuxInfo || {}
    const status = incoming.Status

    // Moderation Result Callback (audio/image)
    if (eventType && (eventType.endsWith('_result'))) {
      // Only process if code is 0 (success)
      if (code !== 0) {
        Logger.warn('Moderation result callback with non-success code', { code, taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }

      // Directly update DB with image when received in callback
      const imgUrl = detail.ImgUrl
      const meetingId = auxInfo.RoomId
      if (imgUrl && meetingId) {
        try {
          const {
            dbModels: {
              LiveStreamMetadata: LiveStreamModel
            } = {},
            sequelizeTransaction
          } = this.context || {}
          if (LiveStreamModel) {
            // Check if record exists first
            const found = await LiveStreamModel.findOne({ where: { meetingId }, transaction: sequelizeTransaction })
            if (!found) {
              Logger.warn('No LiveStreamMetadata found for meetingId, cannot update streamImageUrl', { meetingId })
            } else {
              // Only update if streamImageUrl is not set, or 1 min has passed since last update
              const now = Date.now()
              const lastDbUpdate = found.lastDbUpdate || 0
              const shouldUpdate = !found.streamImageUrl || !lastDbUpdate || (now - lastDbUpdate > 60000)
              Logger.info('[ZEGO MODERATION CALLBACK] streamImageUrl update check', {
                meetingId,
                current: found.streamImageUrl,
                imgUrl,
                lastDbUpdate,
                now,
                shouldUpdate
              })
              if (shouldUpdate) {
                // Save lastDbUpdate in a non-persistent way (not in DB, just for this process)
                // If you want to persist, you need a column or use Redis
                found.lastDbUpdate = now
                const [affectedRows] = await LiveStreamModel.update(
                  { streamImageUrl: imgUrl },
                  { where: { meetingId }, transaction: sequelizeTransaction }
                )
                if (affectedRows === 0) {
                  Logger.warn('LiveStreamMetadata update did not affect any rows', { meetingId, imgUrl })
                } else {
                  Logger.info('Updated streamImageUrl in LiveStreamMetadata (rate-limited update)', { meetingId, imgUrl })
                }
              } else {
                Logger.info('Skipped streamImageUrl update (rate limit)', { meetingId, imgUrl, lastDbUpdate, now })
              }
            }
          } else {
            Logger.error('LiveStreamMetadata model missing from context; cannot update streamImageUrl', { meetingId })
          }
        } catch (err) {
          console.log('======err', err)
          Logger.error('Error updating streamImageUrl in DB', { error: err?.message || err, meetingId, imgUrl })
        }
      }

      // Only store violation if RiskLevel is REJECT or REVIEW
      const riskLevel = detail.RiskLevel
      if (riskLevel === 'PASS') {
        Logger.info('Moderation result callback: PASS, no violation', { taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }
      // Defensive: ensure models are available on the request context
      const {
        dbModels: {
          ZegoContentModeration: ZegoContentModerationModel,
          ZegoModerationViolation: ZegoModerationViolationModel,
          LiveStreamMetadata: LiveStreamModel
        } = {},
        sequelizeTransaction
      } = this.context || {}
      if (!ZegoContentModerationModel || !ZegoModerationViolationModel) {
        Logger.error('DB models missing from context; ensure contextMiddleware is applied to the route', {
          hasDbModels: !!(this.context && this.context.dbModels),
          taskId
        })
        return { taskId, violationsDetected: 0, violations: [], errors: { message: 'DB models unavailable' } }
      }
      const moderationTask = await ZegoContentModerationModel.findOne({
        where: { taskId },
        transaction: sequelizeTransaction
      })
      if (!moderationTask) {
        Logger.warn('Moderation task not found for incoming callback', { taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }
      // Store violation
      const violation = await ZegoModerationViolationModel.create({
        taskId,
        meetingId: auxInfo.RoomId || moderationTask.meetingId || null,
        userId: moderationTask.userId || null,
        riskLevel: riskLevel || null,
        riskType: detail.RiskLabel1 || null,
        businessType: detail.BusinessLabel1 || null,
        contentText: detail.Content || detail.AudioUrl || detail.ImgUrl || null,
        audioSegmentUrl: detail.AudioUrl || null,
        preAudioSegmentUrl: detail.PreAudioUrl || null,
        confidence: detail.Probability || null,
        segmentTimestamp: this.normalizeSegmentTimestamp(auxInfo),
        rawData: detail,
        notificationSent: false,
        detectedAt: new Date()
      }, { transaction: sequelizeTransaction })
      Logger.warn('Moderation violation recorded', { taskId, violationId: violation.id, riskLevel: violation.riskLevel, riskType: violation.riskType })
      // Send Slack notification (non-blocking)
      try {
        await this.sendSlackNotification(moderationTask, detail, violation.id)
        violation.notificationSent = true
        await violation.save({ transaction: sequelizeTransaction })
      } catch (notifyErr) {
        Logger.error('Slack notify failed', { error: notifyErr?.message || notifyErr, violationId: violation.id })
      }
      // Mark moderation task as completed if riskLevel is REJECT
      if (riskLevel === 'REJECT') {
        moderationTask.status = 'COMPLETED'
        moderationTask.stoppedAt = new Date()
        await moderationTask.save({ transaction: sequelizeTransaction })
        Logger.info('Moderation task updated to COMPLETED', { taskId })
      }
      return {
        taskId,
        violationsDetected: 1,
        violations: [{ id: violation.id, riskLevel: violation.riskLevel, riskType: violation.riskType }]
      }
    }

    // Moderation Status Callback (audio/image)
    if (eventType && (eventType.endsWith('_status'))) {
      // Only process if code is 0 (success)
      if (code !== 0) {
        Logger.warn('Moderation status callback with non-success code', { code, taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }
      // Defensive: ensure models are available on the request context
      const {
        dbModels: {
          ZegoContentModeration: ZegoContentModerationModel
        } = {},
        sequelizeTransaction
      } = this.context || {}
      if (!ZegoContentModerationModel) {
        Logger.error('DB models missing from context; ensure contextMiddleware is applied to the route', {
          hasDbModels: !!(this.context && this.context.dbModels),
          taskId
        })
        return { taskId, violationsDetected: 0, violations: [], errors: { message: 'DB models unavailable' } }
      }
      const moderationTask = await ZegoContentModerationModel.findOne({
        where: { taskId },
        transaction: sequelizeTransaction
      })
      if (!moderationTask) {
        Logger.warn('Moderation task not found for incoming status callback', { taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }
      // If Status is 0, mark as completed
      if (status === 0) {
        moderationTask.status = 'COMPLETED'
        moderationTask.stoppedAt = new Date()
        await moderationTask.save({ transaction: sequelizeTransaction })
        Logger.info('Moderation task updated to COMPLETED (status callback)', { taskId })
      }
      return { taskId, violationsDetected: 0, violations: [] }
    }

    // Fallback: log and return nothing processed
    Logger.info('Unknown or unsupported moderation callback event', { eventType, taskId })
    return { taskId, violationsDetected: 0, violations: [] }
  }

  /**
   * Send a Slack notification for a recorded violation
   *
   * @param {Object} moderationTask - Moderation task DB record (ZegoContentModeration)
   * @param {Object} result - Violation result object (riskType, riskLevel, text, etc.)
   * @param {string|number} violationId - ID of the created violation DB record
   * @returns {Promise<void>}
   */
  async sendSlackNotification(moderationTask, result, violationId) {
    try {
      const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL
      if (!slackWebhookUrl) {
        Logger.warn('SLACK_WEBHOOK_URL not configured, skipping notification')
        return
      }

      const message = {
        blocks: [
          {
            type: 'header',
            text: { type: 'plain_text', text: '🚨 Content Moderation Violation Detected', emoji: true }
          },
          {
            type: 'section',
            fields: [
              { type: 'mrkdwn', text: `*Risk Level:*\n${result.riskLevel || result.level || 'N/A'}` },
              { type: 'mrkdwn', text: `*Risk Type:*\n${result.riskType || result.type || 'N/A'}` },
              { type: 'mrkdwn', text: `*Room ID:*\n${moderationTask.meetingId || 'N/A'}` },
              { type: 'mrkdwn', text: `*Task ID:*\n${moderationTask.taskId || 'N/A'}` },
              { type: 'mrkdwn', text: `*Violation ID:*\n${violationId}` },
              { type: 'mrkdwn', text: `*User ID:*\n${moderationTask.userId || 'N/A'}` }
            ]
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Content:*\n\`\`\`${result.text || 'Audio content or snapshot'}\`\`\``
            }
          }
        ]
      }

      await axios.post(slackWebhookUrl, message, { headers: { 'Content-Type': 'application/json' }, timeout: 5000 })
      Logger.info('Slack notification sent', { violationId, riskLevel: result.riskLevel || result.level })
    } catch (error) {
      Logger.error('Error sending Slack notification', { error: error?.message || error, violationId })
    }
  }
}
