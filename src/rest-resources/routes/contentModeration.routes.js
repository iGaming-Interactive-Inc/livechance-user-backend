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

export default router
