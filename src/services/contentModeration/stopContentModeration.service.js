import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import Logger from '../../libs/logger'
import crypto from 'crypto'

export default class StopContentModerationService extends ServiceBase {
  async run() {
    const {
      dbModels: { ZegoContentModeration: ZegoContentModerationModel },
      sequelizeTransaction
    } = this.context

    const { taskId, meetingId } = this.args

    try {
      // Validate input
      if (!taskId) {
        this.addError('RequestInputValidationErrorType', 'Task ID is required')
        return
      }

      Logger.info('🛑 Stopping content moderation', { taskId, meetingId })

      // Find the moderation task in database
      const moderationTask = await ZegoContentModerationModel.findOne({
        where: { taskId },
        transaction: sequelizeTransaction
      })

      if (!moderationTask) {
        Logger.warn('⚠️ Moderation task not found', { taskId })
        this.addError('ResourceNotFoundErrorType', 'Moderation task not found')
        return
      }

      // Prepare request body for ZEGOCLOUD API
      const requestBody = {
        TaskId: taskId
      }

      // Call ZEGOCLOUD API to stop moderation
      const zegoResponse = await this.callZegoModerationAPI(
        'StartCensorVideoV2',
        requestBody
      )

      if (!zegoResponse || zegoResponse.Code !== 0) {
        Logger.error('❌ ZEGOCLOUD moderation stop failed', {
          taskId,
          response: zegoResponse
        })
        this.addError(
          'ExternalServiceErrorType',
          'Failed to stop content moderation with ZEGOCLOUD'
        )
        return
      }

      // Update moderation task status in database
      moderationTask.status = 'STOPPED'
      moderationTask.stoppedAt = new Date()
      await moderationTask.save({ transaction: sequelizeTransaction })

      Logger.info('✅ Content moderation stopped successfully', {
        taskId,
        stoppedAt: moderationTask.stoppedAt
      })
      console.log('=======Moderation stopped successfully', { taskId });
      return {
        taskId,
        message: 'Content moderation stopped successfully'
      }
    } catch (error) {
      console.error('=====Error in StopContentModerationService:', error);
      Logger.error('❌ Error stopping content moderation', {
        error: error.message,
        taskId
      })
      this.addError('InternalServerErrorType', 'Failed to stop content moderation')
      throw error
    }
  }

  /**
   * Generate ZEGO Server API signature
   * Signature = MD5(AppId + SignatureNonce + ServerSecret + Timestamp)
   */
  generateZegoSignature({ appId, signatureNonce, timestamp }) {
    const secret = process.env.ZEGO_SECRET_KEY
    if (!secret) {
      throw new Error('ZEGO_SECRET_KEY not configured')
    }

    const stringToSign = `${appId}${signatureNonce}${secret}${timestamp}`

    return crypto
      .createHash('md5')
      .update(stringToSign, 'utf8')
      .digest('hex')
  }

  /**
   * Call ZEGOCLOUD moderation API
   */
  async callZegoModerationAPI(action, requestBody) {
    const appId = process.env.ZEGO_APP_ID
    if (!appId) {
      throw new Error('ZEGO_APP_ID not configured')
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const signatureNonce = crypto.randomBytes(16).toString('hex')

    const signature = this.generateZegoSignature({
      appId,
      signatureNonce,
      timestamp
    })

    const url =
      `https://rtc-api.zego.im/` +
      `?Action=${action}` +
      `&AppId=${appId}` +
      `&Timestamp=${timestamp}` +
      `&SignatureNonce=${signatureNonce}` +
      `&SignatureVersion=2.0` +
      `&Signature=${signature}`

    Logger.info('📡 ZEGO stop moderation request', {
      action,
      taskId: requestBody.TaskId
    })

    try {
      const response = await axios.post(url, requestBody, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      })

      return response.data
    } catch (error) {
      Logger.error('❌ ZEGOCLOUD API call failed', {
        action,
        error: error.message,
        status: error.response?.status,
        data: error.response?.data
      })
      throw error
    }
  }
}
