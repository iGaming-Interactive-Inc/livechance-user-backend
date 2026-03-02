import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import RouletteGameController from '../../../controllers/rouletteGame.controller'
import { TOP_BET_TYPE } from '../../../../libs/constants'

const rouletteGameRoutes = express.Router()

const postPlaceBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betDetails: { $ref: '/rouletteGameBet.json#/properties/betDetails' },
      clientSeed: { $ref: '/rouletteGameBet.json#/properties/clientSeed' },
      currencyId: { $ref: '/wallet.json#/properties/currencyId' }
    },
    required: ['betDetails', 'clientSeed', 'currencyId']
  },
  responseSchema: {
    default: {
      $ref: '/rouletteGameBet.json'
    }
  }
}

const getMyBetsSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'number' },
      offset: { type: 'number' }
    },
    required: ['limit', 'offset']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        count: { type: 'number' },
        rows: {
          type: 'array',
          items: {
            $ref: '/rouletteGameBet.json'
          }
        }
      }
    }
  }
}

const getTopBetsSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string', default: '10' },
      offset: { type: 'string', default: '0' },
      type: { type: 'string', enum: [TOP_BET_TYPE.BIGGEST_WIN, TOP_BET_TYPE.HUGE_WIN] }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        count: { type: 'number' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              userId: { type: 'string' },
              createdAt: { type: 'string' },
              betAmount: { type: 'string' },
              winningAmount: { type: ['string', 'null'] },
              result: { type: 'string' },
              currencyId: { type: 'string' },
              profit: { type: 'string' },
              user: {
                type: 'object',
                properties: {
                  userName: { type: 'string' }
                }
              },
              game: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }
}

const getAllBetsSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        count: { type: 'number' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              userId: { type: 'string' },
              createdAt: { type: 'string' },
              betAmount: { type: 'string' },
              winningAmount: { type: ['string', 'null'] },
              result: { type: 'string' },
              currencyId: { type: 'string' },
              user: {
                type: 'object',
                properties: {
                  userName: { type: 'string' }
                }
              },
              game: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }
}

// my-bets route
rouletteGameRoutes
  .route('/my-bets').get(
    contextMiddleware(),
    authenticationMiddleWare,
    RouletteGameController.getMyBets,
    responseValidationMiddleware(getMyBetsSchemas)
  )

// place-bet route
rouletteGameRoutes
  .route('/place-bet').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postPlaceBetSchemas),
    RouletteGameController.placeBet,
    responseValidationMiddleware(postPlaceBetSchemas)
  )

// check-provable fair route
rouletteGameRoutes
  .route('/check-fairness').post(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    RouletteGameController.checkFairness,
    responseValidationMiddleware()
  )

// top-bets route
rouletteGameRoutes
  .route('/top-bets').get(
    contextMiddleware(),
    requestValidationMiddleware(getTopBetsSchemas),
    RouletteGameController.topBets,
    responseValidationMiddleware(getTopBetsSchemas)
  )

// all-bets route
rouletteGameRoutes
  .route('/all-bets').get(
    contextMiddleware(),
    requestValidationMiddleware(),
    RouletteGameController.allBets,
    responseValidationMiddleware(getAllBetsSchemas)
  )

export default rouletteGameRoutes
