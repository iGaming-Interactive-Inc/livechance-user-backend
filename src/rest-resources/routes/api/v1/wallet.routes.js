import express from 'express'
import WalletController from '../../../controllers/wallet.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const walletRoutes = express.Router()

const postWithdrawRequestSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      withdrawalAmount: { type: 'number' },
      withdrawalAddress: { type: 'string' },
      walletId: { type: 'number' }
    },
    required: ['walletId', 'withdrawalAmount', 'withdrawalAddress']
  },
  responseSchema: {
    default: {
      type: 'object',
      properties: {
        id: { $ref: '/transaction.json#/properties/id' },
        amount: { $ref: '/transaction.json#/properties/amount' },
        status: { $ref: '/transaction.json#/properties/status' },
        comments: { $ref: '/transaction.json#/properties/comments' },
        createdAt: { $ref: '/transaction.json#/properties/createdAt' },
        updatedAt: { $ref: '/transaction.json#/properties/updatedAt' }
      }

    }
  }
}

walletRoutes
  .route('/create-wallet')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    WalletController.createWallet,
    responseValidationMiddleware()
  )

walletRoutes
  .route('/generate-address')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    WalletController.generateAddress,
    responseValidationMiddleware()
  )

walletRoutes
  .route('/withdraw-request')
  .post(
    contextMiddleware(true),
    authenticationMiddleWare,
    WalletController.withdrawRequest,
    responseValidationMiddleware(postWithdrawRequestSchemas)
  )

export default walletRoutes
