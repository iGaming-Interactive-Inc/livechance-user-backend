import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import HostController from '../../../controllers/host.controller'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import hostAuthenticationMiddleWare from '../../../middlewares/hostAuthentication.middleware'

const hostRoutes = express.Router()

const postHostSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      firstName: { type: 'string' },
      lastName: { type: 'string' },
      userName: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string' },
      password: { type: 'string' },
      dateOfBirth: { type: 'string' },
      countryCode: { type: 'string' },
      active: { type: 'boolean' },
      emailVerified: { type: 'boolean' }
    },
    required: ['email', 'userName', 'password']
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

const postLoginSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      userNameOrEmail: { type: 'string' },
      password: { type: 'string' }
    },
    required: ['userNameOrEmail', 'password']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        zegocloudToken: { type: 'string' },
        host: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            firstName: { $ref: '/host.json#/properties/firstName' },
            lastName: { $ref: '/host.json#/properties/lastName' },
            userName: { $ref: '/host.json#/properties/userName' },
            phone: { $ref: '/host.json#/properties/phone' },
            email: { $ref: '/host.json#/properties/email' },
            dateOfBirth: { $ref: '/host.json#/properties/dateOfBirth' },
            countryCode: { $ref: '/host.json#/properties/countryCode' },
            active: { $ref: '/host.json#/properties/active' },
            emailVerified: { $ref: '/host.json#/properties/emailVerified' }
          }
        }
      }
    }
  }
}

const getHostDetailsSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      hostId: { type: 'string' }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        hostDetails: { type: 'object' },
        properties: {
          id: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          userName: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          dateOfBirth: { type: 'string' },
          countryCode: { type: 'string' },
          active: { type: 'boolean' },
          emailVerified: { type: 'boolean' }
        }
      }
    }
  }
}

const getTotalTipSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      hostId: { type: 'string' }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        totalTip: { type: 'number' }
      }
    }
  }
}

const editHostProfileSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      firstName: { type: 'string' },
      lastName: { type: 'string' },
      userName: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string' },
      dateOfBirth: { type: 'string' },
      countryCode: { type: 'string' },
      active: { type: 'boolean' },
      emailVerified: { type: 'boolean' }
    }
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

const postLiveStreamSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      hostId: { type: 'string' },
      name: { type: 'string' },
      startTime: { type: 'string' },
      endTime: { type: 'string' },
      meetingId: { type: 'string' },
      isCreatorMode: { type: 'boolean' }
    },
    required: ['hostId', 'meetingId']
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

const postEndStreamSchema = {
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

const postLogoutSchemas = {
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

const getAllChatSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      liveStreamId: { type: 'string' }

    },
    required: ['liveStreamId']
  }
}

const postCreateChatSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      message: { type: 'string' },
      liveStreamId: { type: 'string' }
    },
    required: ['message', 'liveStreamId']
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

hostRoutes
  .route('/create')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(postHostSchemas),
    HostController.createHost,
    responseValidationMiddleware(postHostSchemas)
  )

hostRoutes
  .route('/login')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(postLoginSchemas),
    HostController.loginHost,
    responseValidationMiddleware(postLoginSchemas)
  )

hostRoutes
  .route('/logout')
  .post(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    HostController.logoutHost,
    responseValidationMiddleware(postLogoutSchemas)
  )

hostRoutes
  .route('/details')
  .get(
    contextMiddleware(),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(getHostDetailsSchemas),
    HostController.getHostDetails,
    responseValidationMiddleware()
  )

hostRoutes
  .route('/total-tip')
  .get(
    contextMiddleware(),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(getTotalTipSchemas),
    HostController.getTotalTip,
    responseValidationMiddleware()
  )

hostRoutes
  .route('/edit-profile')
  .put(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(editHostProfileSchema),
    HostController.updateHostDetails,
    responseValidationMiddleware()
  )

hostRoutes
  .route('/publish-stream')
  .post(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(postLiveStreamSchema),
    HostController.publishLiveStream,
    responseValidationMiddleware(postLiveStreamSchema)
  )

hostRoutes
  .route('/end-stream')
  .post(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    HostController.endLiveStream,
    responseValidationMiddleware(postEndStreamSchema)
  )

hostRoutes
  .route('/send-message')
  .post(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(postCreateChatSchema),
    HostController.createChat,
    responseValidationMiddleware(postCreateChatSchema)
  )

hostRoutes
  .route('/chat')
  .get(
    contextMiddleware(true),
    requestValidationMiddleware(getAllChatSchemas),
    hostAuthenticationMiddleWare,
    HostController.getAllChat,
    responseValidationMiddleware()
  )

hostRoutes
  .route('/get-tip-transaction')
  .get(
    contextMiddleware(true),
    hostAuthenticationMiddleWare,
    requestValidationMiddleware(),
    HostController.getHostTipTransaction,
    responseValidationMiddleware()
  )

// get-my-bets
hostRoutes
  .route('/my-bets')
  .get(
    contextMiddleware(false),
    hostAuthenticationMiddleWare,
    HostController.myBets,
    responseValidationMiddleware(getMyBetsSchemas)
  )

hostRoutes
  .route('/delete-stream')
  .post(
    contextMiddleware(true),
    HostController.deleteLiveStream,
    responseValidationMiddleware()
  )

export default hostRoutes
