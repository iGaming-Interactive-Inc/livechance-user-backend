import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import DiceGameController from '../../../controllers/diceGame.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { TOP_BET_TYPE } from '../../../../libs/constants'

const diceGameRoutes = express.Router()

const getMyBetsSchemas = {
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
              number: { type: 'number' },
              winningNumber: { type: 'number' },
              rollOver: { type: 'boolean' },
              clientSeed: { type: 'string' },
              serverSeed: { type: 'string' },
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

const placeBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      number: { $ref: '/diceGameBet.json#/properties/number' },
      currencyId: { $ref: '/wallet.json#/properties/currencyId' },
      rollOver: { $ref: '/diceGameBet.json#/properties/rollOver' },
      betAmount: { $ref: '/diceGameBet.json#/properties/betAmount' },
      clientSeed: { $ref: '/diceGameBet.json#/properties/clientSeed' },
      demoAmount: { type: 'number' }
    },
    required: ['number', 'rollOver', 'clientSeed', 'betAmount', 'currencyId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: {
          $ref: '/diceGameBet.json#/properties/id'
        },
        betAmount: {
          type: 'string'
        },
        winningAmount: {
          type: 'string'
        },
        result: {
          type: 'string'
        },
        number: {
          type: 'number'
        },
        winningNumber: {
          type: 'number'
        },
        rollOver: {
          type: 'boolean'
        },
        currencyId: {
          type: 'string'
        },
        createdAt: {
          $ref: '/diceGameBet.json#/properties/createdAt'
        },
        updatedAt: {
          $ref: '/diceGameBet.json#/properties/updatedAt'
        },
        clientSeed: {
          $ref: '/diceGameBet.json#/properties/clientSeed'
        },
        serverSeed: {
          $ref: '/diceGameBet.json#/properties/serverSeed'
        },
        nextServerSeedHash: {
          $ref: '/diceGameBet.json#/properties/nextServerSeedHash'
        },
        demo: {
          type: 'boolean'
        },
        demoAmount: {
          type: 'number'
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

// place-bet route
diceGameRoutes
  .route('/place-bet').post(
    contextMiddleware(true),
    requestValidationMiddleware(placeBetSchemas),
    authenticationMiddleWare,
    DiceGameController.placeBet,
    responseValidationMiddleware(placeBetSchemas)
  )

diceGameRoutes
  .route('/check-fairness').post(
    contextMiddleware(false),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    DiceGameController.checkFairness,
    responseValidationMiddleware()
  )

// my-bets route
diceGameRoutes
  .route('/my-bets').get(
    contextMiddleware(),
    authenticationMiddleWare,
    DiceGameController.getBets,
    responseValidationMiddleware(getMyBetsSchemas)
  )

diceGameRoutes
  .route('/all-bets').get(
    contextMiddleware(),
    requestValidationMiddleware(),
    DiceGameController.allBets,
    responseValidationMiddleware(getAllBetsSchemas)
  )

diceGameRoutes
  .route('/top-bets').get(
    contextMiddleware(),
    requestValidationMiddleware(getTopBetsSchemas),
    DiceGameController.topBets,
    responseValidationMiddleware(getTopBetsSchemas)
  )
export default diceGameRoutes
