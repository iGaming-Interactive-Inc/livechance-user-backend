import express from 'express'
import BetBehindController from '../../../controllers/betBehind.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const betBehindRoutes = express.Router()

// Viewer: opt into bet-behind
betBehindRoutes
  .route('/opt-in')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.optIn,
    responseValidationMiddleware()
  )

// Viewer: opt out of bet-behind
betBehindRoutes
  .route('/opt-out')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.optOut,
    responseValidationMiddleware()
  )

// Viewer: update bet amount
betBehindRoutes
  .route('/bet-amount')
  .put(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.updateBetAmount,
    responseValidationMiddleware()
  )

// Streamer: select casino game for live stream
betBehindRoutes
  .route('/select-game')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.selectCasinoGame,
    responseValidationMiddleware()
  )

// Streamer: deselect casino game
betBehindRoutes
  .route('/deselect-game')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.deselectCasinoGame,
    responseValidationMiddleware()
  )

// Viewer: get active session state + recent rounds
betBehindRoutes
  .route('/session/:meetingId')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BetBehindController.getActiveSession,
    responseValidationMiddleware()
  )

export default betBehindRoutes
