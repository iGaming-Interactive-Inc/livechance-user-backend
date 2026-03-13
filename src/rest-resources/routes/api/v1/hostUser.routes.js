import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import UserHostController from '../../../controllers/userHost.controller'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import uploadFileMiddleware from '../../../middlewares/uploadFile.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'

const userHostRoutes = express.Router()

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

const getAllChatSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      meetingId: { type: 'string' }

    },
    required: ['meetingId']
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

const updateLiveStreamingDetailsSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      meetingId: { type: 'string' },
      numberOfUsersJoined: { type: ['number', 'string'] }
    },
    required: ['meetingId', 'numberOfUsersJoined']
  },
}

// const postLiveStreamSchema = {
//   bodySchema: {
//     type: 'object',
//     properties: {
//       userId: { type: 'string' },
//       name: { type: 'string' },
//       startTime: { type: 'string' },
//       endTime: { type: 'string' },
//       meetingId: { type: 'string' }
//     },
//     required: ['userId', 'meetingId']
//   },
//   responseSchema: {
//     default: {
//       type: 'object',
//       properties: {
//         message: { type: 'string' }
//       }
//     }
//   }
// }

const postCreateChatSchema = {
  bodySchema: {
    type: 'object',
    properties: {
      message: { type: 'string' },
      meetingId: { type: 'string' }
    },
    required: ['message', 'meetingId']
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

// Query schema for GET /bet-details
const getBetDetailsSchemas = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: ['number', 'string'] },
      offset: { type: ['number', 'string'] }
    }
  }
}

userHostRoutes
  .route('/end-stream')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    UserHostController.endLiveStream,
    responseValidationMiddleware(postEndStreamSchema)
  )

userHostRoutes
  .route('/chat')
  .get(
    contextMiddleware(true),
    requestValidationMiddleware(getAllChatSchemas),
    authenticationMiddleWare,
    UserHostController.getAllChat,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/enable-host')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserHostController.enableHost,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/delete-stream')
  .post(
    contextMiddleware(true),
    UserHostController.deleteLiveStream,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/details')
  .get(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(getHostDetailsSchemas),
    UserHostController.getHostDetails,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/live-stream-details')
  .get(
    contextMiddleware(),
    // authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.getLiveStreamDetails,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/update-live-stream-details')
  .put(
    contextMiddleware(),
    authenticationMiddleWare,
    requestValidationMiddleware(updateLiveStreamingDetailsSchemas),
    UserHostController.updateLiveStreamDetails,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/publish-stream')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.publishLiveStream,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/send-message')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postCreateChatSchema),
    UserHostController.createChat,
    responseValidationMiddleware(postCreateChatSchema)
  )
userHostRoutes
  .route('/get-rating-info')
  .get(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.getRatingInfo,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/live-stream-feedback')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.liveStreamFeedback,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/get-tip-transaction')
  .get(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.getHostTipTransaction,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/upload-stream-profile')
  .post(
    contextMiddleware(true),
    uploadFileMiddleware,
    authenticationMiddleWare,
    UserHostController.uploadStreamProfile,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/get-zego-token')
  .get(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.getZegoToken,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/stream-is-like')
  .get(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.getIsLikeStatus,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/is-like-count')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.isLikeCount,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/bet-details')
  .get(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(getBetDetailsSchemas),
    UserHostController.betDetails,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/total-like-count')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.totalLikeCount,
    responseValidationMiddleware()
  )
userHostRoutes
  .route('/select-game')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.selectGame,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/deselect-game')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserHostController.deselectGame,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/get-guest-zego-token')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    UserHostController.getGuestZegoToken,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/stream-by-username/:username')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    UserHostController.getStreamByUsername,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/stream-state/:meetingId')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    UserHostController.getStreamState,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/guest-publish-stream')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserHostController.guestPublishStream,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/guest-select-game')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserHostController.guestSelectGame,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/guest-end-stream')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserHostController.guestEndStream,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/guest-update-live-stream-details')
  .put(
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserHostController.guestUpdateLiveStreamDetails,
    responseValidationMiddleware()
  )

userHostRoutes
  .route('/guest-stream-heartbeat')
  .put(
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserHostController.guestStreamHeartbeat,
    responseValidationMiddleware()
  )

export default userHostRoutes
