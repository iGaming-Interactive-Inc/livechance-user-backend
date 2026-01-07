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
  /**
   * Run the callback processing flow
   *
   * @returns {Promise<{taskId: string|null, violationsDetected: number, violations: Array}>}
   */
  async run() {

    // DEBUG: Log the full incoming request for inspection
    console.log('=== [ZEGO MODERATION CALLBACK] RAW REQUEST DEBUG ===')
    console.log('Payload:', this.args?.payload)
    console.log('Signature:', this.args?.signature)
    console.log('RawBody:', this.args?.rawBody)
    console.log('Args:', this.args)
    console.log('Context:', this.context)
    // Always log a console for any callback
    console.log('=== [ZEGO MODERATION CALLBACK] Received callback', {
      callbackType: this.args?.callbackType || 'default',
      time: new Date().toISOString(),
      payload: this.args?.payload
    })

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

    // Defensive: always log event type and code
    console.log('=== [ZEGO MODERATION CALLBACK] Event:', eventType, 'Code:', code, 'TaskId:', taskId)

    // Moderation Result Callback (audio/image)
    if (eventType && (eventType.endsWith('_result'))) {
      // Only process if code is 0 (success)
      if (code !== 0) {
        Logger.warn('Moderation result callback with non-success code', { code, taskId })
        return { taskId, violationsDetected: 0, violations: [] }
      }

      // Buffer latest image in Redis for periodic DB update
      const imgUrl = detail.ImgUrl
      const meetingId = auxInfo.RoomId
      if (imgUrl && meetingId) {
        try {
          // Use the correct redis client from redisClient.js
         const redisClient = redisClientObj.client
          const redisKey = `live_stream_image:${meetingId}`
          await redisClient.set(redisKey, imgUrl)
          Logger.info('Buffered latest stream image in Redis', { meetingId, imgUrl })
        } catch (err) {
          Logger.error('Error buffering image in Redis', { error: err?.message || err, meetingId, imgUrl })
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
        segmentTimestamp: auxInfo.ProcessFinishTime || auxInfo.ImgTime || null,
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
