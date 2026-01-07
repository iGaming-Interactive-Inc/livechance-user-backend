import { sendResponse } from '../../helpers/response.helpers'
import StartContentModerationService from '../../services/contentModeration/startContentModeration.service'
import StopContentModerationService from '../../services/contentModeration/stopContentModeration.service'
import ProcessModerationCallbackService from '../../services/contentModeration/processModerationCallback.service'
import Logger from '../../libs/logger'

/**
 * ContentModerationController
 * 
 * Handles HTTP requests related to ZegoCloud content moderation:
 * 1. Starting moderation when streams begin
 * 2. Stopping moderation when streams end
 * 3. Processing webhook callbacks from ZegoCloud with violation details
 * 
 * All endpoints delegate to service layer for business logic.
 * Controller only handles HTTP request/response parsing.
 * 
 * @class ContentModerationController
 */
export default class ContentModerationController {
  /**
   * Start content moderation for a live stream
   * 
   * Triggered when: User publishes a live stream
   * Authentication: Required (JWT token from user)
   * 
   * Request body:
   * - meetingId (string, required): ZegoCloud meeting/room ID
   * 
   * Process:
   * 1. Extract meetingId from request
   * 2. Call StartContentModerationService
   * 3. Service calls ZegoCloud API to start monitoring
   * 4. Service stores taskId in database
   * 5. Return taskId to caller
   * 
   * Response:
   * - taskId: Unique identifier for this moderation session
   * - moderationId: Database record ID
   * - message: Status message
   * 
   * @async
   * @param {Object} req - Express request
   * @param {Object} req.body - { meetingId }
   * @param {Object} req.context - Request context with auth info
   * @param {Object} res - Express response
   * @param {Function} next - Express next middleware
   */
  static async startContentModeration (req, res, next) {
    try {
      // Extract meetingId from request body
      const { meetingId } = req.body

      // Call service to start moderation
      // Service returns: { result, successful, errors }
      const { result, successful, errors } = await StartContentModerationService.execute(
        { meetingId },
        req.context
      )

      // Send formatted response to client
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      // Log unexpected controller-level errors
      Logger.error('❌ Error in startContentModeration controller', { error: error.message })
      next(error)
    }
  }

  /**
   * Stop content moderation for a live stream
   * 
   * Triggered when: Stream ends
   * Authentication: Required (JWT token from user)
   * 
   * Request body:
   * - taskId (string, required): Moderation task ID from start response
   * - meetingId (string, required): ZegoCloud meeting/room ID
   * 
   * Process:
   * 1. Extract taskId and meetingId from request
   * 2. Call StopContentModerationService
   * 3. Service calls ZegoCloud API to stop monitoring
   * 4. Service updates task status to 'STOPPED'
   * 5. Service compiles final violation statistics
   * 6. Return completion status
   * 
   * Response:
   * - message: Status message
   * - violationsCount: Total violations detected during session
   * - finalStatus: Task completion status
   * 
   * @async
   * @param {Object} req - Express request
   * @param {Object} req.body - { taskId, meetingId }
   * @param {Object} req.context - Request context with auth info
   * @param {Object} res - Express response
   * @param {Function} next - Express next middleware
   */
  static async stopContentModeration (req, res, next) {
    try {
      // Extract parameters from request body
      const { taskId, meetingId } = req.body

      // Call service to stop moderation
      // Service returns: { result, successful, errors }
      const { result, successful, errors } = await StopContentModerationService.execute(
        { taskId, meetingId },
        req.context
      )

      // Send formatted response to client
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      // Log unexpected controller-level errors
      Logger.error('❌ Error in stopContentModeration controller', { error: error.message })
      next(error)
    }
  }

  /**
   * Handle ZegoCloud moderation callback/webhook
   * 
   * Triggered by: ZegoCloud servers when violations are detected
   * Authentication: Signature verification (NOT JWT token)
   * Public Endpoint: Can be called by external service
   * 
   * Request:
   * - Body: ZegoCloud moderation result payload (JSON)
   * - Header: x-zego-signature = HMAC-SHA256 signature
   * 
   * Payload contains:
   * - taskId: Moderation task identifier
   * - status: Result status (FINISH, etc.)
   * - violations: Array of detected violations with:
   *   • type: Risk type (EROTIC, DIRTY, etc.)
   *   • level: Severity (REJECT, REVIEW)
   *   • text: Violation text content
   *   • timestamp: When violation occurred
   * 
   * Security:
   * 1. Verify signature using ZEGO_CALLBACK_SECRET
   * 2. Signature prevents tampering and replay attacks
   * 3. Invalid signatures are rejected
   * 
   * Process:
   * 1. Extract payload and signature from request
   * 2. Log webhook receipt for audit trail
   * 3. Call ProcessModerationCallbackService
   * 4. Service verifies signature
   * 5. Service stores violations in database
   * 6. Service sends Slack notification (if violations)
   * 7. Always return 200 OK to acknowledge (prevents retries)
   * 
   * Response:
   * - Always 200 OK (even on error, to prevent webhook retries)
   * - Violations are stored regardless of response
   * - Errors logged for monitoring
   * 
   * @async
   * @param {Object} req - Express request from ZegoCloud
   * @param {Object} req.body - Moderation result payload from ZegoCloud
   * @param {Object} req.headers - HTTP headers with x-zego-signature
   * @param {Object} req.context - Request context (may not have auth)
   * @param {Object} res - Express response
   * @param {Function} next - Express next middleware
   */
  static async handleModerationCallback (req, res, next) {
    try {
      // Log route hit and request data
      console.log('=== [ROUTE HIT] /api/moderation/callback')
      console.log('=== [REQUEST DATA] handleModerationCallback:', {
        body: req.body,
        headers: req.headers,
        rawBody: req.rawBody || null
      })

      // Extract webhook payload and signature from request
      const payload = req.body

      // Support signature in header or inside JSON payload
      const headerSignature = req.headers['x-zego-signature']
      const bodySignature = payload?.signature || payload?.sig
      const signature = headerSignature || bodySignature

      // Capture rawBody if middleware saved it (recommended for signature verification)
      const rawBody = req.rawBody || null

      // Log webhook receipt for monitoring — prefer nested task_id location
      Logger.info('📥 Received moderation callback', {
        taskId: payload?.data?.task_id || payload?.data?.taskId || null,
        hasSignature: !!signature
      })

      // Call service to process callback. We DO NOT forward service errors
      // to the global error handler — webhooks must always respond 200 OK
      // to acknowledge receipt (prevents retries from ZegoCloud).
      const { result, successful, errors } = await ProcessModerationCallbackService.execute(
        { payload, signature, rawBody },
        req.context
      )
      console.log('=====successful', successful)
      console.log('=====errors', errors)

      // If the service added application-level errors (e.g., invalid signature)
      // log them but still return 200 to the caller. Provide minimal payload.
      if (errors && Object.keys(errors).length > 0) {
        Logger.warn('⚠️ Moderation callback processed with service errors', { errors })
        return res.status(200).json({ success: false, message: 'Callback processed with service errors' })
      }

      // Successful processing — respond 200 OK
      return res.status(200).json({ success: true, data: result || {} })
    } catch (error) {
      // Log error but still return 200 to prevent ZegoCloud from retrying
      Logger.error('❌ Error in handleModerationCallback controller', { error: error.message })
      // Return 200 OK to acknowledge receipt and prevent webhook retries
      // Violations may still have been partially processed and stored
      res.status(200).json({
        success: false,
        message: 'Callback processed with errors'
      })
    }
  }

  /**
   * Handle Zego result callback (detections / screenshots)
   * Public endpoint intended for `ResultCallbackUrl`.
   */
  static async handleResultCallback (req, res, next) {
    try {
      // Log route hit and request data
      console.log('=== [ROUTE HIT] /api/moderation/result-callback')
      console.log('=== [REQUEST DATA] handleResultCallback:', {
        body: req.body,
        headers: req.headers,
        rawBody: req.rawBody || null
      })

      const payload = req.body
      const headerSignature = req.headers['x-zego-signature']
      const bodySignature = payload?.signature || payload?.sig
      const signature = headerSignature || bodySignature
      const rawBody = req.rawBody || null

      Logger.info('📥 Received moderation RESULT callback', { taskId: payload?.data?.task_id || null, hasSignature: !!signature })

      const { result, successful, errors } = await ProcessModerationCallbackService.execute(
        { payload, signature, rawBody, callbackType: 'result' },
        req.context
      )

      if (errors && Object.keys(errors).length > 0) {
        Logger.warn('⚠️ Result callback processed with service errors', { errors })
        return res.status(200).json({ success: false, message: 'Callback processed with service errors' })
      }

      return res.status(200).json({ success: true, data: result || {} })
    } catch (error) {
      Logger.error('❌ Error in handleResultCallback controller', { error: error.message })
      res.status(200).json({ success: false, message: 'Callback processed with errors' })
    }
  }

  /**
   * Handle Zego status callback (task lifecycle events)
   * Public endpoint intended for `StatusCallbackUrl`.
   */
  static async handleStatusCallback (req, res, next) {
    try {
      // Log route hit and request data
      console.log('=== [ROUTE HIT] /api/moderation/status-callback')
      console.log('=== [REQUEST DATA] handleStatusCallback:', {
        body: req.body,
        headers: req.headers,
        rawBody: req.rawBody || null
      })

      const payload = req.body
      const headerSignature = req.headers['x-zego-signature']
      const bodySignature = payload?.signature || payload?.sig
      const signature = headerSignature || bodySignature
      const rawBody = req.rawBody || null

      Logger.info('📥 Received moderation STATUS callback', { taskId: payload?.data?.task_id || null, hasSignature: !!signature })

      const { result, successful, errors } = await ProcessModerationCallbackService.execute(
        { payload, signature, rawBody, callbackType: 'status' },
        req.context
      )

      if (errors && Object.keys(errors).length > 0) {
        Logger.warn('⚠️ Status callback processed with service errors', { errors })
        return res.status(200).json({ success: false, message: 'Callback processed with service errors' })
      }

      return res.status(200).json({ success: true, data: result || {} })
    } catch (error) {
      Logger.error('❌ Error in handleStatusCallback controller', { error: error.message })
      res.status(200).json({ success: false, message: 'Callback processed with errors' })
    }
  }
}
