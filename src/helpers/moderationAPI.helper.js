import axios from 'axios'
import Logger from '../libs/logger'

class ModerationAPIHelper {
  constructor() {
    this.adminBackendUrl = process.env.ADMIN_BACKEND_URL_HTTPS || 'http://admin-backend:7002'
    this.adminServiceToken =
    process.env.ADMIN_SERVICE_TOKEN || process.env.INTERNAL_SERVICE_TOKEN
  }
  
  /**
   * Start moderation for a stream
   * Calls admin/backend POST /api/v1/moderation/start
   * @param {string} roomId - ZEGO room ID
   * @param {string} eventId - Event identifier
   * @returns {object} Response with taskId
  */
 async startModeration(roomId, eventId) {
    try {
      Logger.info('📡 Starting moderation via inter-service call', {
        roomId,
        eventId,
        adminUrl: this.adminBackendUrl
      })

      if (!this.adminServiceToken) {
        Logger.warn('⚠️ ADMIN_SERVICE_TOKEN not configured, moderation may not work')
      }

      const response = await axios.post(
        `${this.adminBackendUrl}/api/v1/moderation/start`,
        {
          roomId,
          eventId
        },
        {
          headers: {
            Authorization: `Bearer ${this.adminServiceToken}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      )

      if (response.data && response.data.code === 'START_MODERATION_SUCCESS') {
        const taskId = response.data.data.taskId

        Logger.info('✅ Moderation started via inter-service', { taskId, roomId })

        return {
          success: true,
          taskId,
          status: 'running'
        }
      }

      throw new Error(`Admin API error: ${response.data?.message}`)
    } catch (error) {
      Logger.error('❌ Failed to start moderation via admin API', {
        error: error.message,
        roomId,
        eventId,
        status: error.response?.status
      })

      // Don't throw - graceful degradation
      return {
        success: false,
        error: error.message,
        taskId: null
      }
    }
  }

  /**
   * Stop moderation for a stream
   * Calls admin/backend POST /api/v1/moderation/stop
   * @param {string} taskId - Task ID from start
   * @returns {object} Response confirming stop
   */
  async stopModeration(taskId) {
    try {
      if (!taskId) {
        Logger.warn('⚠️ No taskId provided to stop moderation')
        return { success: false, error: 'No taskId' }
      }

      Logger.info('📡 Stopping moderation via inter-service call', {
        taskId,
        adminUrl: this.adminBackendUrl
      })

      const response = await axios.post(
        `${this.adminBackendUrl}/api/v1/moderation/stop`,
        {
          taskId
        },
        {
          headers: {
            Authorization: `Bearer ${this.adminServiceToken}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      )

      if (response.data && response.data.code === 'STOP_MODERATION_SUCCESS') {
        Logger.info('✅ Moderation stopped via inter-service', { taskId })

        return {
          success: true,
          taskId,
          status: 'stopped'
        }
      }

      throw new Error(`Admin API error: ${response.data?.message}`)
    } catch (error) {
      Logger.error('❌ Failed to stop moderation via admin API', {
        error: error.message,
        taskId,
        status: error.response?.status
      })

      // Don't throw - graceful degradation
      return {
        success: false,
        error: error.message,
        taskId
      }
    }
  }

  /**
   * Get admin backend URL
   * @returns {string} Admin backend URL
   */
  getAdminBackendUrl() {
    return this.adminBackendUrl
  }

  /**
   * Get service token
   * @returns {string} Service token for auth
   */
  getServiceToken() {
    return this.adminServiceToken
  }
}

export default new ModerationAPIHelper()
