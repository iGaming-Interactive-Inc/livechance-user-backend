import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import CommonGameController from '../../../controllers/commonGame.controller'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const commonGameRoutes = express.Router()

const GetGameSettingsSchema = {
  querySchema: {
    type: 'object',
    properties: {
      gameId: { type: 'string' }
    },
    required: ['gameId']
  }
}

commonGameRoutes
  .route('/game-settings')
  .get(
    contextMiddleware(false),
    requestValidationMiddleware(GetGameSettingsSchema),
    CommonGameController.gameSettings,
    responseValidationMiddleware()
  )

commonGameRoutes
  .route('/add-custom-favourite')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    CommonGameController.addCustomFavoriteGame,
    responseValidationMiddleware()
  )

commonGameRoutes
  .route('/remove-custom-favourite')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    CommonGameController.removeCustomFavoriteGame,
    responseValidationMiddleware()
  )

// get all favourite game route
commonGameRoutes.route('/custom-favourite').get(
  contextMiddleware(),
  requestValidationMiddleware(),
  authenticationMiddleWare,
  CommonGameController.getCustomFavoriteGame,
  responseValidationMiddleware()
)

export default commonGameRoutes
