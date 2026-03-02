import express from 'express'
import { ROULETTE_BET_TYPES } from '../../../../utils/atomicRoulette.utils'
import AtomicRouletteController from '../../../controllers/atomicRoulette.controller'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { TOP_BET_TYPE } from '../../../../libs/constants'

const atomicRouletteRoutes = express.Router()

const postPlaceAtomicRouletteBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betDetails: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: { type: 'number' },
            betNumber: { type: 'number' },
            betType: { enum: Object.values(ROULETTE_BET_TYPES) }
          },
          required: ['amount', 'betType', 'betNumber']
        }
      },
      currencyId: { type: 'string' },
      hostId: { type: 'string' },
      meetingId: { type: 'string' },
      clientSeed: { type: 'string' }
    },
    required: ['betDetails', 'currencyId', 'hostId', 'clientSeed']
  }
}

const postPlaceHostBetSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betDetails: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: { type: 'number' },
            betNumber: { type: 'number' },
            betType: { enum: Object.values(ROULETTE_BET_TYPES) }
          },
          required: ['amount', 'betType', 'betNumber']
        }
      },
      currencyId: { type: 'string' },
      meetingId: { type: 'string' },
      isCreatorMode: { type: 'boolean' },
      clientSeed: { type: 'string' }
    },
    required: ['betDetails', 'currencyId', 'meetingId', 'clientSeed']
  }
}

const postPlaceBetOnHostBoardSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      betDetails: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: { type: 'number' },
            betNumber: { type: 'number' },
            betType: { enum: Object.values(ROULETTE_BET_TYPES) }
          },
          required: ['amount', 'betType', 'betNumber']
        }
      },
      currencyId: { type: 'string' },
      hostId: { type: 'string' }
    },
    required: ['betDetails', 'currencyId', 'hostId']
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
              id: { $ref: '/atomicRouletteBet.json#/properties/id' },
              betAmount: {
                $ref: '/atomicRouletteBet.json#/properties/betAmount'
              },
              winningAmount: {
                $ref: '/atomicRouletteBet.json#/properties/winningAmount'
              },
              result: { $ref: '/atomicRouletteBet.json#/properties/result' },
              currencyId: {
                $ref: '/atomicRouletteBet.json#/properties/currencyId'
              },
              createdAt: {
                $ref: '/atomicRouletteBet.json#/properties/createdAt'
              },
              updatedAt: {
                $ref: '/atomicRouletteBet.json#/properties/updatedAt'
              },
              atomicRouletteRoundDetail: {
                type: 'object',
                properties: {
                  id: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/id'
                  },
                  roundId: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/roundId'
                  },
                  winningNumber: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/winningNumber'
                  },
                  roundHash: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/roundHash'
                  },
                  createdAt: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/roundId'
                  },
                  updatedAt: {
                    $ref: '/atomicRouletteRoundDetail.json#/properties/roundId'
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}

const postSentTipSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      hostId: { type: 'string' },
      tipAmount: { type: 'number' },
      liveStreamId: { type: 'string' },
      currencyId: { type: 'string' }
    },
    required: ['hostId', 'tipAmount', 'liveStreamId', 'currencyId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        message: { type: 'string' }
      }
    }
  }
}

const postCreateChatSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      message: { type: 'string' },
      receiverId: { type: 'string' },
      isPrivate: { type: 'boolean' },
      hostId: { type: 'string' },
      liveStreamId: { type: 'string' }
    },
    required: ['message', 'hostId', 'liveStreamId']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        message: { type: 'string' }
      },
      required: ['message']
    }
  }
}

const getMessagesSchema = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string' },
      offset: { type: 'string' },
      liveStreamId: { type: 'string' }
    },
    required: ['liveStreamId']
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
              userName: { type: 'string' },
              actioneeId: { type: 'string' },
              hostId: { type: 'string' },
              actioneeType: { type: ['string', 'null'] },
              message: { type: 'string' },
              status: { type: 'number' },
              isContainOffensiveWord: { type: 'boolean' },
              containTip: { type: ['number', 'null'] },
              isPrivate: { type: 'boolean' },
              user: {
                type: 'object',
                properties: {
                  userName: { type: 'string' }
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
      type: { type: 'string', enum: [TOP_BET_TYPE.BIGGEST_WIN, TOP_BET_TYPE.HUGE_WIN] },
      meetingId: { type: 'string' }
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
              actioneeId: { type: 'string' },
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

const getTopWinsSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string', default: '10' },
      offset: { type: 'string', default: '0' },
      meetingId: { type: 'string' }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        totalsRows: { type: 'array', items: { type: 'object' } },
        totals: { type: 'array', items: { type: 'object' } },
        totalsByCurrency: { type: 'object' },
        count: { type: 'number' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              actioneeId: { type: 'string' },
              winningAmount: { type: ['string', 'null'] },
              betAmount: { type: ['string', 'null'] },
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
        },
        rowsGc: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              actioneeId: { type: 'string' },
              winningAmount: { type: ['string', 'null'] },
              betAmount: { type: ['string', 'null'] },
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
        },
        me: {
          type: 'object',
          properties: {
            sc: {
              type: 'object',
              properties: {
                count: { type: 'number' },
                rows: { type: 'array', items: { type: 'object' } }
              }
            },
            gc: {
              type: 'object',
              properties: {
                count: { type: 'number' },
                rows: { type: 'array', items: { type: 'object' } }
              }
            }
          }
        },
        wins: {
          type: 'object',
          properties: {
            sc: {
              type: 'object',
              properties: {
                count: { type: 'number' },
                rows: { type: 'array', items: { type: 'object' } }
              }
            },
            gc: {
              type: 'object',
              properties: {
                count: { type: 'number' },
                rows: { type: 'array', items: { type: 'object' } }
              }
            }
          }
        }
      }
    }
  }
}

const postCheckFairnessSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      serverSeedHash: { type: 'string' }
    },
    required: ['serverSeedHash']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        verified: { type: 'boolean' },
        roundId: { type: 'string' },
        serverSeed: { type: 'string' },
        serverSeedHash: { type: 'string' },
        clientSeeds: {
          type: 'array',
          items: { type: 'string' }
        },
        nonce: { type: 'number' },
        expectedResult: { type: 'number' },
        actualResult: { type: 'number' },
        message: { type: 'string' },
        betsCount: { type: 'number' },
        playersContributed: { type: 'number' },
        legacy: { type: 'boolean' },
        winningNumber: { type: 'number' }
      }
    }
  }
}

const getRouletteRoundDetailsSchema = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string' },
      offset: { type: 'string' },
      liveStreamId: { type: 'string' }
    },
    required: ['liveStreamId']
  },
}

// place-bet || atomic-roulette/place-bet
atomicRouletteRoutes
  .route('/place-bet').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postPlaceAtomicRouletteBetSchemas),
    AtomicRouletteController.placeBet,
    responseValidationMiddleware()
  )

// cancel-bet
atomicRouletteRoutes
  .route('/cancel-bet')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    AtomicRouletteController.cancelBet,
    responseValidationMiddleware()
  )

// get-my-bets
atomicRouletteRoutes
  .route('/my-bets')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    AtomicRouletteController.myBets,
    responseValidationMiddleware(getMyBetsSchemas)
  )

// send-tip
atomicRouletteRoutes
  .route('/send-tip').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postSentTipSchemas),
    AtomicRouletteController.sendTip,
    responseValidationMiddleware(postSentTipSchemas)
  )

atomicRouletteRoutes
  .route('/send-message')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(postCreateChatSchema),
    authenticationMiddleWare,
    AtomicRouletteController.createUserChat,
    responseValidationMiddleware(postCreateChatSchema)
  )

atomicRouletteRoutes
  .route('/round-details')
  .get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(getRouletteRoundDetailsSchema),
    AtomicRouletteController.getRouletteRoundDetails,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/chat')
  .get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(getMessagesSchema),
    AtomicRouletteController.getUserChat,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/tips-transactions')
  .get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    AtomicRouletteController.getTipsTransactions,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/host-place-bet')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postPlaceHostBetSchemas),
    AtomicRouletteController.placeHostBet,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/host-board/bet')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postPlaceBetOnHostBoardSchemas),
    AtomicRouletteController.placeBetOnHostBoard,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/top-bets').get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(getTopBetsSchemas),
    AtomicRouletteController.topBets,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/top-wins').get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(getTopWinsSchemas),
    AtomicRouletteController.topWins,
    responseValidationMiddleware(getTopWinsSchemas)
  )

atomicRouletteRoutes
  .route('/check-fairness').post(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(postCheckFairnessSchemas),
    AtomicRouletteController.checkFairness,
    responseValidationMiddleware(postCheckFairnessSchemas)
  )

atomicRouletteRoutes
  .route('/stop-round').post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    AtomicRouletteController.stopRound,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/server-time')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    AtomicRouletteController.getServerTime,
    responseValidationMiddleware()
  )

atomicRouletteRoutes
  .route('/ntp-server-time')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    AtomicRouletteController.getNtpServerTime,
    responseValidationMiddleware()
  )

export default atomicRouletteRoutes
