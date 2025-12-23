import ServiceBase from '../../libs/serviceBase'
import Logger from '../../libs/logger'
import axios from 'axios'

export default class ProcessModerationCallbackService extends ServiceBase {
  async run() {
    const {
      dbModels: {
        ZegoContentModeration: ZegoContentModerationModel,
        ZegoModerationViolation: ZegoModerationViolationModel,
        LiveStreamMetadata: LiveStreamModel
      } = {},
      sequelizeTransaction
    } = this.context || {}

    const { payload } = this.args || {}
    Logger.info('ProcessModerationCallbackService called')

    let incoming = payload || {}
    if (typeof payload === 'string') {
      try {
        incoming = JSON.parse(payload)
      } catch (e) {
        Logger.warn('Unable to parse payload string, using raw string', { error: e?.message || e })
        incoming = {}
      }
    }

    // Prefer nested data object
    const data = incoming.data || incoming || {}
    const taskId = data.task_id || data.taskId || null
    const roomId = data.room_id || data.roomId || data.stream_id || data.streamId || null

    if (!taskId) {
      Logger.warn('No task_id present in moderation callback payload')
      return { taskId: null, violationsDetected: 0, violations: [] }
    }

    // Defensive: ensure models are available on the request context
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

    // Verify referenced live stream exists (use meetingId from payload or stored task)
    const combinedRoomId = roomId || moderationTask.meetingId || null
    if (combinedRoomId && LiveStreamModel) {
      try {
        const liveStreamExist = await LiveStreamModel.count({
          where: { meetingId: combinedRoomId },
          transaction: sequelizeTransaction
        })

        if (liveStreamExist === 0) {
          Logger.warn('Live stream not found for incoming moderation callback', { taskId, roomId: combinedRoomId })
          return { taskId, violationsDetected: 0, violations: [] }
        }
      } catch (err) {
        Logger.error('Error checking live stream existence', { error: err?.message || err, taskId, roomId: combinedRoomId })
        // Proceeding without failing the whole flow; the moderation task exists so continue
      }
    }

    Logger.info('Processing moderation callback', { taskId, roomId })

    // Build list of violation results from payload
    const labels = Array.isArray(data.labels) ? data.labels : []
    const score = data.score == null ? null : Number(data.score)
    const snapshot = data.snapshot_url || data.snapshotUrl || null

    const censorResults = []
    if ((data.result && (data.result === 'violation' || data.result === 'violate')) || labels.length > 0) {
      if (labels.length > 0) {
        for (const lbl of labels) {
          censorResults.push({
            riskLevel: score != null ? (score >= 90 ? 'REJECT' : 'REVIEW') : 'REVIEW',
            riskType: lbl,
            type: lbl,
            confidence: score,
            text: snapshot ? `Snapshot: ${snapshot}` : null,
            rawLabel: lbl
          })
        }
      } else {
        // Generic violation if result says violation but no labels
        censorResults.push({
          riskLevel: score != null ? (score >= 90 ? 'REJECT' : 'REVIEW') : 'REVIEW',
          riskType: data.type || 'unknown',
          type: data.type || 'unknown',
          confidence: score,
          text: snapshot ? `Snapshot: ${snapshot}` : null
        })
      }
    }

    const createdViolations = []

    for (const r of censorResults) {
      try {
        const violation = await ZegoModerationViolationModel.create({
          taskId,
          meetingId: roomId || moderationTask.meetingId || null,
          userId: moderationTask.userId || null,
          riskLevel: r.riskLevel || null,
          riskType: r.riskType || r.type || r.rawLabel || null,
          businessType: r.businessType || null,
          contentText: r.text || null,
          audioSegmentUrl: r.audioUrl || r.audio_url || null,
          preAudioSegmentUrl: r.preAudioUrl || r.pre_audio_url || null,
          confidence: r.confidence || null,
          segmentTimestamp: r.startTime || r.start_time || null,
          rawData: r,
          notificationSent: false,
          detectedAt: new Date()
        }, { transaction: sequelizeTransaction })

        createdViolations.push(violation)

        Logger.warn('Moderation violation recorded', { taskId, violationId: violation.id, riskLevel: violation.riskLevel, riskType: violation.riskType })

        // Send Slack notification (non-blocking to overall flow)
        try {
          await this.sendSlackNotification(moderationTask, r, violation.id)
          violation.notificationSent = true
          await violation.save({ transaction: sequelizeTransaction })
        } catch (notifyErr) {
          Logger.error('Slack notify failed', { error: notifyErr?.message || notifyErr, violationId: violation.id })
        }
      } catch (e) {
        Logger.error('Failed to create violation record', { error: e?.message || e, taskId })
      }
    }

    // Update moderation task status if incoming indicates completion
    const statusRaw = (data.status || data.result || '').toString().toUpperCase()
    if (statusRaw === 'FINISHED' || statusRaw === 'STOPPED' || statusRaw === 'COMPLETED' || statusRaw === 'VIOLATION') {
      moderationTask.status = 'COMPLETED'
      moderationTask.stoppedAt = new Date()
      await moderationTask.save({ transaction: sequelizeTransaction })
      Logger.info('Moderation task updated to COMPLETED', { taskId })
    }

    return {
      taskId,
      violationsDetected: createdViolations.length,
      violations: createdViolations.map(v => ({ id: v.id, riskLevel: v.riskLevel, riskType: v.riskType }))
    }
  }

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
