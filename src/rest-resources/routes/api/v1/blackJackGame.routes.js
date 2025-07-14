import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import BlackJackGameController from '../../../controllers/blackJackGame.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { TOP_BET_TYPE } from '../../../../libs/constants'

const blackJackGameRoutes = express.Router()

const postPlaceBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betAmount: { type: 'number' },
      currencyId: { type: 'string' },
      clientSeed: { type: 'string' }
    },
    required: ['betAmount', 'currencyId', 'clientSeed']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        playerHand: { type: 'array' },
        playersPoint: { type: 'number' },
        playersAcePoint: { type: 'number' },
        dealersPoint: { type: 'number' },
        dealersAcePoint: { type: 'number' },
        dealerHand: { type: 'array' },
        gameResult: { type: ['string', 'null'] },
        result: { type: ['string', 'null'] },
        canDouble: { type: 'boolean' },
        canInsurance: { type: 'boolean' },
        canSplit: { type: 'boolean' },
        nextServerSeedHash: { type: 'string' },
        betAmount: { type: 'number' },
        betCreatedAt: { type: 'string' },
        currencyId: { type: 'string' },
        userId: { type: 'string' },
        gameId: { type: 'number' },
        winningAmount: { type: 'number' },
        clientSeed: { type: 'string' },
        serverSeed: { type: 'string' }
      }
    }
  }
}

const postHitSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betId: { type: 'number' }
    },
    required: ['betId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        playerHand: { type: 'array' },
        playersPoint: { type: 'number' },
        playersAcePoint: { type: 'number' },
        dealerHand: { type: 'array' },
        gameResult: { type: ['string', 'null'] },
        result: { type: ['string', 'null'] },
        winningAmount: { type: 'number' },
        dealersPoint: { type: 'number' },
        dealersAcePoint: { type: 'number' },
        betAmount: { type: 'number' },
        betCreatedAt: { type: 'string' },
        currencyId: { type: 'string' },
        userId: { type: 'string' },
        gameId: { type: 'number' },
        clientSeed: { type: 'string' },
        serverSeed: { type: 'string' }
      }
    }
  }
}

const postStandSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betId: { type: 'number' }
    },
    required: ['betId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        userId: { type: 'string' },
        playerHand: { type: 'array' },
        playersPoint: { type: 'number' },
        playersAcePoint: { type: 'number' },
        dealerHand: { type: 'array' },
        gameResult: { type: ['string', 'null'] },
        result: { type: ['string', 'null'] },
        isDouble: { type: 'boolean' },
        winningAmount: { type: 'number' },
        dealersPoint: { type: 'number' },
        dealersAcePoint: { type: 'number' },
        isSplit: { type: 'boolean' },
        betAmount: { type: 'string' },
        parentBetId: { type: ['string', 'null'] },
        roundId: { type: 'string' },
        currencyId: { type: 'string' },
        currentGameSettings: { type: 'string' },
        clientSeed: { type: 'string' },
        serverSeed: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' },
        insuranceWinAmount: { type: ['number', 'null'] },
        insuranceBetAmount: { type: ['string', 'null'] },
        insuranceResult: { type: ['string', 'null'] },
        isInsurance: { type: 'boolean' }
      }
    }
  }
}

const postDoubleBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betId: { type: 'number' }
    },
    required: ['betId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        userId: { type: 'string' },
        playerHand: { type: 'array' },
        playersPoint: { type: 'number' },
        playersAcePoint: { type: 'number' },
        dealerHand: { type: 'array' },
        gameResult: { type: ['string', 'null'] },
        result: { type: ['string', 'null'] },
        isDouble: { type: 'boolean' },
        winningAmount: { type: 'number' },
        dealersPoint: { type: 'number' },
        dealersAcePoint: { type: 'number' },
        isSplit: { type: 'boolean' },
        betAmount: { type: 'string' },
        parentBetId: { type: ['string', 'null'] },
        roundId: { type: 'string' },
        currencyId: { type: 'string' },
        currentGameSettings: { type: 'string' },
        clientSeed: { type: 'string' },
        serverSeed: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' }
      }
    }
  }
}

const postSplitBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betId: { type: 'number' }
    },
    required: ['betId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        userId: { type: 'string' },
        playerHand: { type: 'array' },
        playersPoint: { type: 'number' },
        playersAcePoint: { type: 'number' },
        dealerHand: { type: 'array' },
        gameResult: { type: ['string', 'null'] },
        result: { type: ['string', 'null'] },
        isDouble: { type: 'boolean' },
        winningAmount: { type: 'number' },
        dealersPoint: { type: 'number' },
        dealersAcePoint: { type: 'number' },
        isSplit: { type: 'boolean' },
        betAmount: { type: 'string' },
        parentBetId: { type: ['string', 'null'] },
        roundId: { type: 'string' },
        currencyId: { type: 'string' },
        currentGameSettings: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' }
      }
    }
  }
}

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
              insuranceResult: { type: ['string', 'null'] },
              insuranceBetAmount: { type: ['string', 'null'] },
              insuranceWinAmount: { type: ['string', 'null'] },
              result: { type: 'string' },
              serverSeed: { type: 'string' },
              clientSeed: { type: 'string' },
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

const getBetsSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        bet: {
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

// place-bet route
blackJackGameRoutes
  .route('/place-bet').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postPlaceBetSchemas),
    BlackJackGameController.placeBet,
    responseValidationMiddleware(postPlaceBetSchemas)
  )

// hit route
blackJackGameRoutes
  .route('/hit').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postHitSchemas),
    BlackJackGameController.hit,
    responseValidationMiddleware(postHitSchemas)
  )

// Stand route
blackJackGameRoutes
  .route('/stand').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postStandSchemas),
    BlackJackGameController.stand,
    responseValidationMiddleware()
  )

// Double Bet Route
blackJackGameRoutes
  .route('/double-bet').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postDoubleBetSchemas),
    BlackJackGameController.doubleBet,
    responseValidationMiddleware()
  )

// Split Bet Route
blackJackGameRoutes
  .route('/split-bet').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postSplitBetSchemas),
    BlackJackGameController.splitBet,
    responseValidationMiddleware()
  )

// Place Insurance Route
blackJackGameRoutes
  .route('/place-insurance').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BlackJackGameController.placeInsurance,
    responseValidationMiddleware()
  )

// User's BlackJack Unfinished bet
blackJackGameRoutes
  .route('/unfinished-bet').get(
    contextMiddleware(),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BlackJackGameController.getBlackJackUnfinishedBet,
    responseValidationMiddleware()
  )

// User's BlackJack current hand status
blackJackGameRoutes
  .route('/update-current-hand-status').post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    BlackJackGameController.updateCurrentHandStatus,
    responseValidationMiddleware()
  )

// User's BlackJack high roller bets
blackJackGameRoutes
  .route('/top-bets').get(
    contextMiddleware(),
    requestValidationMiddleware(getTopBetsSchemas),
    BlackJackGameController.topBets,
    responseValidationMiddleware(getTopBetsSchemas)
  )

// get-my-bets route
blackJackGameRoutes
  .route('/my-bets')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    BlackJackGameController.myBets,
    responseValidationMiddleware(getMyBetsSchemas)
  )

blackJackGameRoutes
  .route('/all-bets')
  .get(
    contextMiddleware(false),
    BlackJackGameController.allBets,
    responseValidationMiddleware(getAllBetsSchemas)
  )

blackJackGameRoutes
  .route('/check-fairness')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    BlackJackGameController.checkFairness,
    responseValidationMiddleware()
  )
blackJackGameRoutes
  .route('/get-bets')
  .get(
    contextMiddleware(false),
    BlackJackGameController.getBets,
    responseValidationMiddleware(getBetsSchemas)
  )

export default blackJackGameRoutes
