import express from 'express'
import BonusController from '../../../controllers/bonus.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const bonusRoutes = express.Router()

bonusRoutes
  .route('/list')
  .get(
    contextMiddleware(false),
    requestValidationMiddleware(),
    BonusController.getAllBonuses,
    responseValidationMiddleware()
  )

bonusRoutes
  .route('/list-user-bonus')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.getUserBonusDetails,
    responseValidationMiddleware()
  )

bonusRoutes
  .route('/claim-user-bonus')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.claimUserBonusAmount,
    responseValidationMiddleware()
  )

bonusRoutes
  .route('/all-rewards-detail')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.getUserAllRewardsDetails,
    responseValidationMiddleware()
  )

// bonusRoutes
//   .route('/daily-bonus-detail')
//   .get(
//     contextMiddleware(false),
//     requestValidationMiddleware(),
//     BonusController.DailyBonusDetails,
//     responseValidationMiddleware()
//   )

// bonusRoutes
//   .route('/all-rank-detail')
//   .get(
//     contextMiddleware(false),
//     requestValidationMiddleware(),
//     BonusController.GetAllRankDetails,
//     responseValidationMiddleware()
//   )

// bonusRoutes
//   .route('/get-split-bonus')
//   .get(
//     contextMiddleware(false),
//     authenticationMiddleWare,
//     requestValidationMiddleware(),
//     BonusController.GetSplitBonus,
//     responseValidationMiddleware()
//   )

bonusRoutes
  .route('/claim-all-bonus')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.claimAllUserBonusAmount,
    responseValidationMiddleware()
  )

bonusRoutes
  .route('/claimable-list')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.getAllClaimableBonuses,
    responseValidationMiddleware()
  )

bonusRoutes
  .route('/activate-wagering')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BonusController.activateWagering,
    responseValidationMiddleware()
  )

export default bonusRoutes
