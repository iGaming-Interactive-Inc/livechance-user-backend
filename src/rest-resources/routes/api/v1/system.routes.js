import express from 'express'
import SystemController from '../../../controllers/system.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { rateLimiterMiddleware } from '../../../middlewares/rateLimiter.middleware'

const systemRoutes = express.Router()

const getGetGameSettingsSchemas = {
  responseSchema: {
    default: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { $ref: '/gameSetting.json#/properties/id' },
          gameId: { $ref: '/gameSetting.json#/properties/gameId' },
          minBet: { $ref: '/gameSetting.json#/properties/minBet' },
          maxBet: { $ref: '/gameSetting.json#/properties/maxBet' },
          maxProfit: { $ref: '/gameSetting.json#/properties/maxProfit' },
          houseEdge: { $ref: '/gameSetting.json#/properties/houseEdge' },
          minOdds: { $ref: '/gameSetting.json#/properties/minOdds' },
          maxOdds: { $ref: '/gameSetting.json#/properties/maxOdds' },
          minAutoRate: { $ref: '/gameSetting.json#/properties/minAutoRate' },
          createdAt: { $ref: '/gameSetting.json#/properties/createdAt' },
          updatedAt: { $ref: '/gameSetting.json#/properties/updatedAt' }
        }
      }
    }
  }
}

const getGetAllCurrencySchemas = {
  responseSchema: {
    default: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { $ref: '/currency.json#/properties/id' },
          name: { $ref: '/currency.json#/properties/name' },
          code: { $ref: '/currency.json#/properties/code' },
          primary: { $ref: '/currency.json#/properties/primary' },
          exchangeRate: { $ref: '/currency.json#/properties/exchangeRate' },
          isFiat: { $ref: '/currency.json#/properties/isFiat' },
          units: { $ref: '/currency.json#/properties/units' },
          createdAt: { $ref: '/currency.json#/properties/createdAt' },
          updatedAt: { $ref: '/currency.json#/properties/updatedAt' }
        }
      }
    }
  }
}

const getGetGameDetailsSchemas = {
  responseSchema: {
    default: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { $ref: '/games.json#/properties/id' },
          name: { $ref: '/games.json#/properties/name' },
          status: { $ref: '/games.json#/properties/status' },
          createdAt: { $ref: '/games.json#/properties/createdAt' },
          updatedAt: { $ref: '/games.json#/properties/updatedAt' }
        }
      }
    }
  }
}

const getTotalWinningAmountSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        totalWinningAmount: { type: 'number' }
      },
      required: ['totalWinningAmount']
    }
  }
}

const getTotalBetsSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        totalBets: { type: 'number' }
      },
      required: ['totalBets']
    }
  }
}

const getListOfHostSchema = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string' },
      offset: { type: 'string' },
      userName: { type: 'string' },
      email: { type: 'string' },
      status: { type: 'string' },
      isLiveStreamingActive: { type: 'string' }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        count: { type: 'number' },
        result: { type: 'array' }
      }
    }
  }
}

// get-banners route
systemRoutes.route('/get-banners')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getBanners,
    responseValidationMiddleware()
  )

// get-game-settings route
systemRoutes.route('/get-game-settings')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getGameSettings,
    responseValidationMiddleware(getGetGameSettingsSchemas)
  )

// get-all-currency route
systemRoutes.route('/get-all-currency')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getAllCurrency,
    responseValidationMiddleware(getGetAllCurrencySchemas)
  )

// get-game-details
systemRoutes.route('/get-game-details')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getGameDetails,
    responseValidationMiddleware(getGetGameDetailsSchemas)
  )

// increase-affiliateCount
systemRoutes.route('/increase-affiliateCount')
  .put(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    SystemController.increaseAffiliateCount,
    responseValidationMiddleware()
  )

// get-total-winning-amount route
systemRoutes.route('/get-total-winning-amount')
  .get(
    contextMiddleware(false),
    SystemController.getTotalWinningAmount,
    responseValidationMiddleware(getTotalWinningAmountSchemas)
  )

// get-total-bets route
systemRoutes.route('/get-total-bets')
  .get(
    contextMiddleware(false),
    SystemController.getTotalBets,
    responseValidationMiddleware(getTotalBetsSchemas)
  )

// get-all-cms route
systemRoutes.route('/get-all-cms')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getAllCms, responseValidationMiddleware()
  )

// category route
systemRoutes.route('/casino-transaction')
  .get(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getAllCasinoTransaction,
    responseValidationMiddleware()
  )

// add favourite game route
systemRoutes.route('/add-favourite-game')
  .post(
    rateLimiterMiddleware(350, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.addFavoriteGame,
    responseValidationMiddleware()
  )

// remove favourite game route
systemRoutes.route('/remove-favourite-game')
  .post(
    rateLimiterMiddleware(350, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.removeFavoriteGame,
    responseValidationMiddleware()
  )

// get all favourite game route
systemRoutes.route('/get-favourite-game')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.getFavoriteGame,
    responseValidationMiddleware()
  )

// get Custom game transactions
systemRoutes.route('/all-bets')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getAllBets,
    responseValidationMiddleware()
  )

// get my Custom game transactions
systemRoutes.route('/my-bets')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.getMyBets,
    responseValidationMiddleware()
  )

// get my Custom game transactions
systemRoutes.route('/top-bets')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getTopBets,
    responseValidationMiddleware()
  )

systemRoutes
  .route('/list-game-images')

  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getAllGameImages,
    responseValidationMiddleware()
  )

systemRoutes
  .route('/list-wonder-girls')

  .get(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getAllWonderGirls,
    responseValidationMiddleware()
  )

// get-casino-game-details
systemRoutes.route('/list-casino-games')

  .get(
    contextMiddleware(false),
    SystemController.getCasinoGameDetails,
    responseValidationMiddleware()
  )

// get-casino-categories
systemRoutes.route('/list-casino-categories')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    SystemController.getCasinocategories,
    responseValidationMiddleware()
  )

// add favourite game route
systemRoutes.route('/add-custom-favourite-game')
  .post(
    rateLimiterMiddleware(10, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.addCustomFavoriteGame,
    responseValidationMiddleware()
  )

// remove favourite game route
systemRoutes.route('/remove-custom-favourite-game')
  .post(
    rateLimiterMiddleware(10, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.removeCustomFavoriteGame,
    responseValidationMiddleware()
  )

systemRoutes.route('/get-recent-played-games')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    SystemController.getRecentPlayedGame,
    responseValidationMiddleware()
  )

systemRoutes.route('/get-providers')
  .get(
    rateLimiterMiddleware(100, 10),
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getProvidersList,
    responseValidationMiddleware()
  )

systemRoutes
  .route('/host/list')

  .get(
    contextMiddleware(false),
    requestValidationMiddleware(getListOfHostSchema),
    SystemController.getListOfHost,
    responseValidationMiddleware()
  )

systemRoutes.route('/announcement')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getAnnouncement,
    responseValidationMiddleware()
  )

systemRoutes.route('/wins')
  .get(
    contextMiddleware(false),
    requestValidationMiddleware(),
    SystemController.getWinners,
    responseValidationMiddleware()
  )

systemRoutes.route('/leaderboardByGame')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    SystemController.getLeaderboardByGame,
    responseValidationMiddleware()
  )

export default systemRoutes
