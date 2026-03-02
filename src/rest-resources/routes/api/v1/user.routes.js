import express from 'express'
import UserController from '../../../controllers/user.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import uploadFileMiddleware from '../../../middlewares/uploadFile.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { rateLimiterMiddleware } from '../../../middlewares/rateLimiter.middleware'
// import geoBlockMiddleware from '../../../middlewares/geoBlock.middleware'

const postSendVerifyEmailSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      email: { type: 'string' }
    },
    required: ['email']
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

const postForgotPasswordSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      userNameOrEmail: { type: 'string' }
    },
    required: ['userNameOrEmail']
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

// const getUserDetailSchemas = {
//   responseSchema: {
//     default: {
//       type: 'object',
//       properties: {
//         user: { $ref: '/user.json#' },
//         serverSeedHash: {
//           type: 'object',
//           properties: {
//             rouletteGameServerSeedHash: { type: 'string' },
//             blackJackGameServerSeedHash: { type: 'string' },
//             diceGameServerSeedHash: { type: 'string' }
//           }
//         }
//       }
//     }
//   }
// }

const postSignupSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      firstName: { type: 'string' },
      lastName: { type: 'string' },
      email: { type: 'string' },
      password: {
        type: 'string',
        pattern: '(?=.*[A-Z])',
        minLength: 5
      },
      userName: { type: 'string' },
      referrerCode: { type: 'string' },
      affiliatedBy: { type: 'string' },
      dateOfBirth: { type: 'string' },
      country: { type: 'string' },
      countryCode: { type: 'string' },
      affiliateId: { type: 'string' },
      affiliateHash: { type: 'string' }
    },
    // required: ['email', 'password']
    required: ['email', 'password', 'userName']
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
      password: { type: 'string' },
      userToken: { type: 'number' }
    },
    required: ['userNameOrEmail', 'password']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        message: { type: 'string' },
        serverSeedHash: {
          type: 'object',
          properties: {
            rouletteGameServerSeedHash: { type: 'string' },
            blackJackGameServerSeedHash: { type: 'string' },
            diceGameServerSeedHash: { type: 'string' }
          }
        },
        user: {
          type: 'object',
          properties: {
            id: { $ref: '/user.json#/properties/id' },
            firstName: { $ref: '/user.json#/properties/firstName' },
            lastName: { $ref: '/user.json#/properties/lastName' },
            email: { $ref: '/user.json#/properties/email' },
            userName: { $ref: '/user.json#/properties/userName' }
          }
        }
      },
      required: ['accessToken', 'message', 'serverSeedHash']
    }
  }
}

const postCheckUserAddressSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      ethereumAddress: {
        type: 'string'
      }
    },
    required: ['ethereumAddress']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        nonce: { $ref: '/user.json#/properties/nonce' }
      },
      required: ['nonce']
    }
  }
}

// const postLoginWithMetaMaskSchemas = {
//   bodySchema: {
//     type: 'object',
//     properties: {
//       ethereumAddress: { type: 'string' },
//       signedMessage: { type: 'string' }
//     },
//     required: ['ethereumAddress', 'signedMessage']
//   },
//   responseSchema: {
//     default: {
//       type: 'object',
//       properties: {
//         accessToken: { type: 'string' },
//         user: {
//           $ref: '/user.json'
//         }
//       },
//       required: ['accessToken']
//     }
//   }
// }

const postCheckAuthenticatedUserAddressSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      ethereumAddress: {
        type: 'string'
      }
    },
    required: ['ethereumAddress']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        nonce: { $ref: '/user.json#/properties/nonce' }
      },
      required: ['nonce']
    }
  }
}

// const postLoginAuthenticatedUserWithMetaMaskSchemas = {
//   bodySchema: {
//     type: 'object',
//     properties: {
//       ethereumAddress: { type: 'string' },
//       signedMessage: { type: 'string' }
//     },
//     required: ['ethereumAddress', 'signedMessage']
//   },
//   responseSchema: {
//     default: {
//       $ref: '/user.json'
//     }
//   }
// }

const postChangePasswordSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      oldPassword: { type: 'string' },
      newPassword: {
        type: 'string',
        minLength: 5,
        pattern: '(?=.*[A-Z])'
      }
    },
    required: ['oldPassword', 'newPassword']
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

const putUpdatePhoneSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      countryCode: {
        type: 'string',
        pattern: '^[0-9]+$',
        minLength: 1,
        maxLength: 3
      },
      newPhone: {
        type: 'string',
        pattern: '^[0-9]+$',
        minLength: 5,
        maxLength: 15
      }
    },
    required: ['countryCode', 'newPhone']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        countryCode: { $ref: '/user.json#/properties/countryCode' },
        phone: { $ref: '/user.json#/properties/phone' },
        message: { type: 'string' }
      },
      required: ['message']
    }
  }
}

const putUpdateProfileSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      userName: {
        type: 'string',
        pattern: '^[a-zA-Z0-9]*$',
        minLength: 5,
        maxLength: 50
      },
      firstName: {
        type: 'string',
        pattern: '^[a-zA-Z]*$',
        minLength: 2,
        maxLength: 50
      },
      lastName: {
        type: 'string',
        pattern: '^[a-zA-Z]*$',
        minLength: 2,
        maxLength: 50
      },
      dateOfBirth: {
        type: 'string'
      },
      signInIp: {
        type: 'string'
      },
      gender: {
        type: 'string',
        enum: ['male', 'female', 'other']
      },
      locale: {
        type: 'string',
        pattern: '^[a-zA-Z]*$',
        minLength: 2,
        maxLength: 30
      }
    }
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        userName: { $ref: '/user.json#/properties/userName' },
        firstName: { $ref: '/user.json#/properties/firstName' },
        lastName: { $ref: '/user.json#/properties/lastName' },
        dateOfBirth: { $ref: '/user.json#/properties/dateOfBirth' },
        signInIp: { $ref: '/user.json#/properties/signInIp' },
        gender: { $ref: '/user.json#/properties/gender' },
        locale: { $ref: '/user.json#/properties/locale' },
        message: { type: 'string' }
      },
      required: ['message']
    }
  }
}

const postVerifyEmailTokenSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      id: {
        type: 'integer'
      },
      token: {
        type: 'string'
      },
      userType: {
        type: 'string'
      }
    },
    required: ['id', 'token']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            email: { $ref: '/user.json#/properties/email' }
          }
        },
        message: { type: 'string' },
        user: {
          type: 'object',
          properties: {
            id: { $ref: '/user.json#/properties/id' },
            firstName: { $ref: '/user.json#/properties/firstName' },
            lastName: { $ref: '/user.json#/properties/lastName' },
            email: { $ref: '/user.json#/properties/email' },
            userName: { $ref: '/user.json#/properties/userName' }
          }
        },
        serverSeedHash: {
          type: 'object',
          properties: {
            rouletteGameServerSeedHash: { type: 'string' },
            blackJackGameServerSeedHash: { type: 'string' },
            diceGameServerSeedHash: { type: 'string' }
          }
        },
        accessToken: { type: 'string' } // Add accessToken field here
      },
      required: ['message', 'accessToken']
    }
  }
}

const postVerifyPasswordTokenSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string'
      },
      token: {
        type: 'string'
      },
      password: { type: 'string' }
    },
    required: ['id', 'token', 'password']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            email: { $ref: '/user.json#/properties/email' }
          }
        },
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

const postGenerateSecretCodeSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        dataURL: { type: 'string' }
      },
      required: ['dataURL']
    }
  }
}

const postDeactivateTwoFactorAuthenticationSchemas = {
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

const postFirstTime2faAuthenticateTokenSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      userToken: { type: 'number' }
    },
    required: ['userToken']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            userName: { $ref: '/user.json#/properties/userName' },
            firstName: { $ref: '/user.json#/properties/firstName' },
            lastName: { $ref: '/user.json#/properties/lastName' },
            email: { $ref: '/user.json#/properties/email' }
          }
        },
        message: { type: 'string' }
      },
      required: ['message']
    }
  }
}

const postSetPrimaryWalletSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      walletId: { $ref: '/wallet.json#/properties/id' }
    },
    required: ['walletId']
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

const postGenerateReferralTokenSchemas = {
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            referralCode: { $ref: '/user.json#/properties/referralCode' }
          }
        },
        message: { type: 'string' }
      },
      required: ['message']
    }
  }
}

// const postTransactionListSchema = {
//   responseSchema: {
//     default: {
//       type: 'object',
//       properties: {
//         count: { type: 'number' },
//         rows: {
//           type: 'array',
//           items: {
//             type: 'object',
//             properties: {
//               id: { $ref: '/paymentTransaction.json#/properties/id' },
//               actioneeType: { $ref: '/paymentTransaction.json#/properties/actioneeType' },
//               actioneeId: { $ref: '/paymentTransaction.json#/properties/actioneeId' },
//               amount: { $ref: '/paymentTransaction.json#/properties/amount' },
//               convertedAmount: { $ref: '/paymentTransaction.json#/properties/convertedAmount' },
//               sourceWalletId: { $ref: '/paymentTransaction.json#/properties/sourceWalletId' },
//               targetWalletId: { $ref: '/paymentTransaction.json#/properties/targetWalletId' },
//               status: { $ref: '/paymentTransaction.json#/properties/status' },
//               paymentMethod: { $ref: '/paymentTransaction.json#/properties/paymentMethod' },
//               paymentGateway: { $ref: '/paymentTransaction.json#/properties/paymentGateway' },
//               transactionId: { $ref: '/paymentTransaction.json#/properties/transactionId' },
//               transactionType: { $ref: '/paymentTransaction.json#/properties/transactionType' },
//               currencyId: { $ref: '/paymentTransaction.json#/properties/currencyId' },
//               isSuccess: { $ref: '/paymentTransaction.json#/properties/isSuccess' },
//               accountType: { $ref: '/paymentTransaction.json#/properties/accountType' },
//               accountNum: { $ref: '/paymentTransaction.json#/properties/accountNum' },
//               moreDetails: { $ref: '/paymentTransaction.json#/properties/moreDetails' },
//               paymentGatewayTxnId: { $ref: '/paymentTransaction.json#/properties/paymentGatewayTxnId' },
//               comments: { $ref: '/paymentTransaction.json#/properties/comments' },
//               createdAt: { $ref: '/paymentTransaction.json#/properties/createdAt' },
//               updatedAt: { $ref: '/paymentTransaction.json#/properties/updatedAt' }
//             }
//           }
//         }
//       }
//     }
//   }
// }

const userRoutes = express.Router()

// send-verify-email route
userRoutes
  .route('/send-verify-email')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(postSendVerifyEmailSchemas),
    UserController.sendVerifyEmail,
    responseValidationMiddleware(postSendVerifyEmailSchemas)
  )

// forgot-password route
userRoutes
  .route('/forgot-password')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(postForgotPasswordSchemas),
    UserController.forgotPassword,
    responseValidationMiddleware(postForgotPasswordSchemas)
  )

// user-detail route
userRoutes
  .route('/user-detail')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    authenticationMiddleWare,
    UserController.getUserDetail,
    responseValidationMiddleware()
  )

// signup route
userRoutes
  .route('/signup')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    // geoBlockMiddleware,
    requestValidationMiddleware(postSignupSchemas),
    UserController.signup,
    responseValidationMiddleware(postSignupSchemas)
  )

// login route
userRoutes
  .route('/login')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserController.login,
    responseValidationMiddleware()
  )

// check-user-address route
userRoutes
  .route('/check-user-address')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(postCheckUserAddressSchemas),
    UserController.checkUserAddress,
    responseValidationMiddleware(postCheckUserAddressSchemas)
  )

// login-with-metaMask route
// userRoutes
//   .route('/login-with-metaMask')
//   .post(
//     rateLimiterMiddleware(20, 15),
//     contextMiddleware(true),
//     requestValidationMiddleware(postLoginWithMetaMaskSchemas),
//     UserController.loginWithMetaMask,
//     responseValidationMiddleware(postLoginWithMetaMaskSchemas)
//   )

// check-authenticated-user-address route
userRoutes
  .route('/check-authenticated-user-address')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postCheckAuthenticatedUserAddressSchemas),
    UserController.checkAuthenticatedUserAddress,
    responseValidationMiddleware(postCheckAuthenticatedUserAddressSchemas)
  )

// login-authenticated-user-with-metaMask route
// userRoutes
//   .route('/login-authenticated-user-with-metaMask')
//   .post(
//     rateLimiterMiddleware(20, 15),
//     contextMiddleware(true),
//     authenticationMiddleWare,
//     requestValidationMiddleware(postLoginAuthenticatedUserWithMetaMaskSchemas),
//     UserController.loginAuthenticatedUserWithMetaMask,
//     responseValidationMiddleware(postLoginAuthenticatedUserWithMetaMaskSchemas)
//   )

// change-password route
userRoutes
  .route('/change-password')
  .put(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postChangePasswordSchemas),
    UserController.changePassword,
    responseValidationMiddleware(postChangePasswordSchemas)
  )

// update-email route
userRoutes
  .route('/update-email')
  .put(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    UserController.updateEmail,
    responseValidationMiddleware()
  )

// update-phone route
userRoutes
  .route('/update-phone')
  .put(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(putUpdatePhoneSchemas),
    UserController.updatePhone,
    responseValidationMiddleware(putUpdatePhoneSchemas)
  )

// update-profile route
userRoutes
  .route('/update-profile')
  .put(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(putUpdateProfileSchemas),
    UserController.updateProfile,
    responseValidationMiddleware(putUpdateProfileSchemas)
  )

// verify-email-token route
userRoutes
  .route('/verify-email-token')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(postVerifyEmailTokenSchemas),
    UserController.verifyEmailToken,
    responseValidationMiddleware(postVerifyEmailTokenSchemas)
  )

// verify-phone-number route
userRoutes
  .route('/verify-phone-number')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    UserController.verifyPhoneNumber,
    responseValidationMiddleware()
  )

// deactivate route
userRoutes
  .route('/deactivate')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    UserController.deactivate,
    responseValidationMiddleware()
  )

// verify-password-token route
userRoutes
  .route('/verify-password-token')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(postVerifyPasswordTokenSchemas),
    UserController.verifyPasswordToken,
    responseValidationMiddleware(postVerifyPasswordTokenSchemas)
  )

// upload-profile-photo route
userRoutes
  .route('/upload-profile-photo')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    uploadFileMiddleware,
    authenticationMiddleWare,
    UserController.uploadProfilePhoto,
    responseValidationMiddleware()
  )

// logout route
userRoutes
  .route('/logout')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    UserController.logout,
    responseValidationMiddleware(postLogoutSchemas)
  )

// generate-secret-code route
userRoutes
  .route('/generate-secret-code')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    UserController.generateSecretCode,
    responseValidationMiddleware(postGenerateSecretCodeSchemas)
  )

// deactivate-two-factor-authentication
userRoutes
  .route('/deactivate-two-factor-authentication')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    UserController.deactivateTwoFactorAuthentication,
    responseValidationMiddleware(postDeactivateTwoFactorAuthenticationSchemas)
  )

// firstTime-2fa-authenticate-token route
userRoutes
  .route('/firstTime-2fa-authenticate-token')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postFirstTime2faAuthenticateTokenSchemas),
    UserController.authenticateTokenFirstTime,
    responseValidationMiddleware(postFirstTime2faAuthenticateTokenSchemas)
  )

// set-primary-wallet route
userRoutes
  .route('/set-primary-wallet')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(postSetPrimaryWalletSchemas),
    UserController.setPrimaryWallet,
    responseValidationMiddleware(postSetPrimaryWalletSchemas)
  )

// generate-referral token route
userRoutes
  .route('/generate-referral-token')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    authenticationMiddleWare,
    UserController.generateReferral,
    responseValidationMiddleware(postGenerateReferralTokenSchemas)
  )

// Payment transaction list route
userRoutes
  .route('/transaction-list')
  .get(
    // rateLimiterMiddleware(20, 15),
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserController.transactionList,
    responseValidationMiddleware()
    // responseValidationMiddleware(postTransactionListSchema)
  )

userRoutes
  .route('/record-user-detail')
  .post(
    rateLimiterMiddleware(20, 15),
    contextMiddleware(true),
    requestValidationMiddleware(),
    UserController.createVisitedUserDetails,
    responseValidationMiddleware()
  )

userRoutes
  .route('/create-feedback')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserController.createUserFeedback,
    responseValidationMiddleware()
  )

userRoutes
  .route('/create-partner')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    // authenticationMiddleWare,
    UserController.createPartner,
    responseValidationMiddleware()
  )

userRoutes
  .route('/zego-token')
  .get(
    contextMiddleware(false),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserController.getZegoToken,
    responseValidationMiddleware()
  )

userRoutes
  .route('/default-bet-setting')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserController.createDefaultBetSettings,
    responseValidationMiddleware()
  )

userRoutes
  .route('/bet-setting')
  .get(
    contextMiddleware(),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserController.getDefaultBetSettings,
    responseValidationMiddleware()
  )

userRoutes
  .route('/toggle-coin')
  .put(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserController.updateCoin,
    responseValidationMiddleware()
  )

userRoutes
  .route('/joinAStream')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserController.joinAStream,
    responseValidationMiddleware()
  )

userRoutes
  .route('/default-player-bet-setting')
  .post(
    contextMiddleware(true),
    requestValidationMiddleware(),
    authenticationMiddleWare,
    UserController.createPlayerDefaultBetSettings,
    responseValidationMiddleware()
  )

userRoutes
  .route('/player-bet-details')
  .get(
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(),
    UserController.playerBetDetails,
    responseValidationMiddleware()
  )

// user-referral-details route
userRoutes
  .route('/user-referral-details')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    authenticationMiddleWare,
    UserController.getUserCommissionDetails,
    responseValidationMiddleware()
  )

export default userRoutes
