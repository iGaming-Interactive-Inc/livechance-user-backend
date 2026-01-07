import ServiceBase from '../../libs/serviceBase'
import axios from 'axios'
import Logger from '../../libs/logger'

import crypto from 'crypto'
import config from '../../configs/app.config'

/**
 * StartContentModerationService
 * 
 * This service initiates content moderation for live streams using ZegoCloud's
 * StartCensorVideoV2 API. It:
 * 1. Validates input parameters (meetingId required)
 * 2. Prepares the moderation request with risk types and business types
 * 3. Calls ZegoCloud API with cryptographic signature
 * 4. Stores moderation task metadata in database for tracking
 * 5. Returns taskId for later reference when stopping moderation
 * 
 * @class StartContentModerationService
 * @extends {ServiceBase}
 */
export default class StartContentModerationService extends ServiceBase {
  /**
   * Main service execution method
   * 
   * Flow:
   * 1. Extract meetingId and userId from request args
   * 2. Validate meetingId is provided
   * 3. Build request body with risk types (10 audio semantics + 4 business types)
   * 4. Call ZegoCloud StartCensorVideoV2 API
   * 5. Handle successful response and extract taskId
   * 6. Store moderation task record in database
   * 7. Return taskId for stream lifecycle tracking
   * 
   * @async
   * @returns {Object} { taskId, moderationId, message } on success
   */
  async run() {
    const {
      dbModels: { ZegoContentModeration: ZegoContentModerationModel },
      sequelizeTransaction
    } = this.context

    const { meetingId, userId } = this.args

    try {
      // Validate required input parameter
      if (!meetingId) {
        this.addError('RequestInputValidationErrorType', 'Meeting ID is required')
        return
      }

      // Log service initialization
      Logger.info('🎬 Starting ZEGO content moderation', { meetingId, userId })

      /**
 * Builds the request body for moderation in ZegoCloud API.
 *
 * The configuration details are as follows:
 * - RoomId: The unique identifier for the ZegoCloud meeting.
 * - IsMixingEnabled: Set to 0 to disable mixing.
 * - EventId: 'live_streaming' to monitor live streaming events.
 * - RiskTypeList: A list of 10 audio semantic detection types:
 *   - EROTIC: Detects sexual or adult content.
 *   - DIRTY: Detects profanity and offensive language.
 *   - POLITY: Detects political sensitive content.
 *   - BAN: Detects banned or prohibited words.
 *   - VIOLENT: Detects violence-related content.
 *   - ADVERT: Detects advertisement or spam content.
 *   - MOAN: Detects explicit sounds.
 *   - AUDIOPOLITICAL: Detects audio political content.
 *   - ANTHEN: Detects national anthem detection.
 *   - BANDAUDIO: Detects copyrighted audio.
 * - BusinessTypeList: A list of 4 business-specific detection types:
 *   - MOINIR: Detects moaning or explicit sounds.
 *   - SING: Detects singing or music.
 *   - LANGUAGE: Detects language.
 *   - VOICE: Detects voice quality or anomalies.
 * - ReturnAllText: Set to 1 to return the complete text of violations.
 * - ReturnPreAudio: Set to 1 to return audio segments with violations.
 * - ReturnFinishInfo: Set to 1 to return the final moderation summary.
 * - AudioLanguage: 'en' for English language detection.
 * - LabelLanguage: 'en' for English labels for results.
 */
      // Construct the base callback URL where Zego will POST moderation results
      // Ensure we provide the full path to the specific result/status endpoints
      const callbackBase = (config && (config.get('user_backend_app_url') ))
      const baseNoSlash = callbackBase ? callbackBase.replace(/\/$/, '') : ''
      const resultCallbackUrl = `${baseNoSlash}/api/v1/content-moderation/result-callback`
      const statusCallbackUrl = `${baseNoSlash}/api/v1/content-moderation/status-callback`
      const requestBody = {
        RoomId: meetingId,
        IsMixingEnabled: 0,
        EventId: 'live_streaming',
        // Audio parameters grouped under AudioParam as per Zego example
        AudioParam: {
          RiskTypeList: [
            'EROTIC',
            'DIRTY',
            'POLITY',
            'BAN',
            'VIOLENT',
            'ADVERT',
            'MOAN',
            'AUDIOPOLITICAL',
            'ANTHEN',
            'BANDAUDIO'
          ],
          ReturnAllText: 1,
          ReturnPreAudio: 1,
          ResultCallbackUrl: resultCallbackUrl,
          StatusCallbackUrl: statusCallbackUrl
        },
        BusinessTypeList: [
          'MOINIR',
          'SING',
          'LANGUAGE',
          'VOICE'
        ],
        AudioLanguage: 'en',
        LabelLanguage: 'en',
        // Video parameters: request screenshots and set detection frequency
        VideoParam: {
          RiskTypeList: [
            'ADVERT',
            'EROTIC',
            'IMGTEXTRISK',
            'POLITY',
            'QRCODE',
            'VIOLENT'
          ],
          ReturnAllImg: 1,
          DetectFrequency: 5,
          ResultCallbackUrl: resultCallbackUrl,
          StatusCallbackUrl: statusCallbackUrl
        },
        ReturnFinishInfo: 1
      }

      // Call ZegoCloud API with generated signature
      const zegoResponse = await this.callZegoModerationAPI(
        'StartCensorVideoV2',
        requestBody
      )
      console.log('======zegoResponse', zegoResponse)
      console.log('=======requestBody', requestBody)

      // Validate API response
      // Code 0 = success, any other code indicates error
      if (!zegoResponse || zegoResponse.Code !== 0) {
        Logger.error('❌ ZEGOCLOUD moderation start failed', {
          meetingId,
          response: zegoResponse,
          request: requestBody
        })
        this.addError(
          'ExternalServiceErrorType',
          'Failed to start content moderation with ZEGOCLOUD'
        )
        return
      }

      // Extract taskId from successful response
      // This ID is used to track, monitor, and stop moderation later
      const taskId = zegoResponse.Data.TaskId

      // Collect and log any image URLs present in the Zego response
      try {
        const imageUrls = this.extractImageUrls(zegoResponse)
        if (imageUrls && imageUrls.length) {
          console.log('===== ZEGO Image URLs found:', imageUrls)
          imageUrls.forEach((url) => console.log('✅ ZEGO image url:', url))
        } else {
          console.log('===== No ZEGO image URLs found in response')
        }
      } catch (e) {
        console.log('===== Error extracting image URLs from ZEGO response', e.message)
      }

      /**
       * Store moderation task in database for tracking and audit trail
       * 
       * Records:
       * - taskId: Unique identifier from ZegoCloud
       * - meetingId: Link to the live stream
       * - userId: Link to stream host
       * - status: 'ACTIVE' = currently monitoring
       * - riskTypes: Array of detection types enabled
       * - businessTypes: Business-specific detection types
       * - isMixingEnabled: Mirror of request configuration
       * - startedAt: Timestamp when moderation began
       */
      const moderationTask = await ZegoContentModerationModel.create(
        {
          taskId,
          meetingId,
          userId,
          status: 'ACTIVE',
          riskTypes: (requestBody.AudioParam && requestBody.AudioParam.RiskTypeList) || null,
          businessTypes: requestBody.BusinessTypeList,
          isMixingEnabled: requestBody.IsMixingEnabled,
          startedAt: new Date()
        },
        { transaction: sequelizeTransaction }
      )
      console.log('=====taskId', taskId);
      console.log('=====meetingId', meetingId);


      // Log successful moderation startup
      Logger.info('✅ Content moderation started', {
        taskId,
        meetingId,
        moderationId: moderationTask.id,
        request: requestBody
      })

      /**
       * Return success response with taskId
       * 
       * taskId: Used by EndLiveStreamService to stop moderation
       * moderationId: Database record ID for queries
       * message: Status message for client
       */
      return {
        taskId,
        moderationId: moderationTask.id,
        message: 'Content moderation started successfully'
      }
    } catch (error) {
      // Log unexpected errors
      Logger.error('❌ Error starting content moderation', {
        message: error.message,
        stack: error.stack
      })
      this.addError('InternalServerErrorType', 'Failed to start content moderation')
      throw error
    }
  }


  /**
   * Generate cryptographic signature for ZegoCloud API requests
   * 
   * ZegoCloud uses MD5-based signature verification for API authentication.
   * The signature ensures:
   * 1. Request authenticity (proves knowledge of secret key)
   * 2. Request integrity (detects tampering)
   * 3. Timestamp validation (prevents replay attacks via nonce)
   * 
   * Signature Algorithm: MD5(AppId + SignatureNonce + Secret + Timestamp)
   * 
   * @param {Object} params - Signature parameters
   * @param {string} params.appId - ZegoCloud application ID
   * @param {string} params.signatureNonce - Random value for uniqueness
   * @param {number} params.timestamp - Unix timestamp
   * @returns {string} MD5 hash signature (hex encoded)
   * @throws {Error} If ZEGO_SECRET_KEY environment variable not set
   */
  generateZegoSignature({ appId, signatureNonce, timestamp }) {
    // Retrieve secret key from environment (stored securely)
    const secret = process.env.ZEGO_SECRET_KEY
    if (!secret) {
      throw new Error('ZEGO_SECRET_KEY not configured')
    }

    // Concatenate components in order required by ZegoCloud
    const stringToSign = `${appId}${signatureNonce}${secret}${timestamp}`

    // Generate MD5 hash and return as hexadecimal string
    return crypto
      .createHash('md5')
      .update(stringToSign, 'utf8')
      .digest('hex')
  }

  /**
   * Call ZegoCloud Moderation API with authentication
   * 
   * This method:
   * 1. Generates security credentials (timestamp, nonce, signature)
   * 2. Constructs the API endpoint URL with authentication parameters
   * 3. Sends POST request with moderation configuration
   * 4. Handles responses and errors
   * 
   * ZegoCloud API Endpoint: https://rtc-api.zego.im/
   * Action: StartCensorVideoV2 = Start audio/video content moderation
   * 
   * Authentication Parameters:
   * - AppId: Application identifier
   * - Timestamp: Unix timestamp (prevents replay attacks)
   * - SignatureNonce: Random 16-byte hex string (ensures uniqueness)
   * - SignatureVersion: '2.0' (API version)
   * - Signature: MD5 hash of (AppId + Nonce + Secret + Timestamp)
   * 
   * @async
   * @param {string} action - API action (e.g., 'StartCensorVideoV2')
   * @param {Object} requestBody - Moderation configuration (risk types, business types, etc.)
   * @returns {Object} ZegoCloud API response with Code and Data fields
   * @throws {Error} If API call fails or credentials missing
   */
  async callZegoModerationAPI(action, requestBody) {
    // Retrieve and validate app ID
    const appId = process.env.ZEGO_APP_ID
    if (!appId) {
      throw new Error('ZEGO_APP_ID not configured')
    }

    // Generate security credentials
    const timestamp = Math.floor(Date.now() / 1000) // Current Unix timestamp
    const signatureNonce = crypto.randomBytes(16).toString('hex') // Random 16-byte value
    console.log('=======signatureNonce', signatureNonce);

    // Generate cryptographic signature
    const signature = this.generateZegoSignature({
      appId,
      signatureNonce,
      timestamp
    })

    console.log('=======signature', signature);
    /**
     * Construct API URL with query parameters
     * 
     * Format: https://rtc-api.zego.im/?Action=...&AppId=...&Timestamp=...&SignatureNonce=...&SignatureVersion=2.0&Signature=...
     * 
     * All parameters are URL-encoded and appended as query string.
     * Request body (moderation config) is sent in POST payload.
     */
    const url =
      `https://rtc-api.zego.im/` +
      `?Action=${action}` +
      `&AppId=${appId}` +
      `&Timestamp=${timestamp}` +
      `&SignatureNonce=${signatureNonce}` +
      `&SignatureVersion=2.0` +
      `&Signature=${signature}`

    // Debug: Log constructed URL (remove in production for security)
    console.log('=======url', url)
    // Log API request for audit trail
    Logger.info('📡 ZEGO request', {
      action,
      appId,
      timestamp,
      signatureNonce
    })

    try {
      /**
       * Execute HTTP POST request to ZegoCloud API
       * 
       * Headers:
       * - Content-Type: application/json (moderation config format)
       * 
       * Body: requestBody (risk types, business types, detection options)
       * 
       * Timeout: 10 seconds (prevents hanging connections)
       */
      console.log('=======requestBody', requestBody);
      const response = await axios.post(url, requestBody, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      })

      // Return API response (contains Code, Data, etc.)
      return response.data
    } catch (error) {
      // Debug: Log error details (remove in production for security)

      // Log detailed error information for troubleshooting
      Logger.error('❌ ZEGOCLOUD API call failed', {
        action,
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      })
      throw error
    }
  }

  /**
   * Recursively scan an object for image URLs and return a unique list.
   * @param {any} obj
   * @returns {string[]} array of image URLs
   */
  extractImageUrls(obj) {
    const urls = []
    const urlRegex = /(https?:\/\/[^\s'"<>]+\.(?:jpg|jpeg|png|gif|webp|bmp|svg))/gi

    const traverse = (value) => {
      if (!value && value !== 0) return
      if (typeof value === 'string') {
        let match
        while ((match = urlRegex.exec(value)) !== null) {
          urls.push(match[0])
        }
      } else if (Array.isArray(value)) {
        value.forEach(traverse)
      } else if (typeof value === 'object') {
        Object.values(value).forEach(traverse)
      }
    }

    traverse(obj)
    return Array.from(new Set(urls))
  }
}
