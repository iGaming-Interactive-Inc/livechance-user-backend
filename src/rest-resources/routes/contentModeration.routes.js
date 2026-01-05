import express from 'express'
import ContentModerationController from '../controllers/contentModeration.controller'
import contextMiddleware from '../middlewares/context.middleware'

const router = express.Router()

/**
 * POST /content-moderation/start
 * Start content moderation for a stream
 * Required: meetingId
 */
router.post('/start', contextMiddleware(true), ContentModerationController.startContentModeration)

/**
 * POST /content-moderation/stop
 * Stop content moderation for a stream
 * Required: taskId, meetingId
 */
router.post('/stop', contextMiddleware(true), ContentModerationController.stopContentModeration)

/**
 * POST /content-moderation/webhook
 * Webhook endpoint for receiving moderation results from ZEGOCLOUD
 * Note: This route should NOT require authentication as it's called by ZEGOCLOUD
 */
router.post('/webhook', contextMiddleware(false), ContentModerationController.handleModerationCallback)

/**
 * POST /content-moderation/result-callback
 * Dedicated callback endpoint for Zego result payloads (detections, screenshots)
 * This endpoint is public and is intended to be set as `ResultCallbackUrl` when
 * starting moderation so Zego will POST detection results (including image URLs).
 */
router.post('/result-callback', contextMiddleware(false), ContentModerationController.handleResultCallback)

/**
 * POST /content-moderation/status-callback
 * Dedicated endpoint for status updates from Zego (task started/stopped/completed)
 * This endpoint is public and is intended to be set as `StatusCallbackUrl` when
 * starting moderation so Zego will notify task lifecycle events.
 */
router.post('/status-callback', contextMiddleware(false), ContentModerationController.handleStatusCallback)

export default router
