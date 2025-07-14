import express from 'express'
import CoinPayment from '../../../controllers/coinPayment.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import validateCoinPaymentIPNMiddleware from '../../../middlewares/validateCoinPaymentIPN.middleware'

const coinPaymentRoutes = express.Router()

const postDepositCallbackSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      txn_id: { type: 'string' },
      amount: { type: 'string' },
      amounti: { type: 'string' },
      currency: { type: 'string' },
      address: { type: 'string' },
      ipn_mode: { type: 'string' },
      ipn_id: { type: 'string' },
      id: { type: 'string' },
      ipn_type: { type: 'string' },
      ipn_version: { type: 'string' },
      merchant: { type: 'string' },
      status: { type: 'string' },
      status_text: { type: 'string' }
    },
    required: ['txn_id', 'merchant', 'address', 'status', 'currency', 'amount', 'amounti']
  }
}

const postWithdrawCallbackSchemas = {
  bodySchema: {
    type: 'object',
    properties: {
      txn_id: { type: 'string' },
      amount: { type: 'string' },
      amounti: { type: 'string' },
      currency: { type: 'string' },
      address: { type: 'string' },
      ipn_mode: { type: 'string' },
      ipn_id: { type: 'string' },
      id: { type: 'string' },
      ipn_type: { type: 'string' },
      ipn_version: { type: 'string' },
      merchant: { type: 'string' },
      status: { type: 'string' },
      status_text: { type: 'string' }
    },
    required: ['txn_id', 'merchant', 'address', 'status', 'currency', 'amount', 'amounti']
  }
}

coinPaymentRoutes
  .route('/deposit-callback')
  .post(
    contextMiddleware(true),
    validateCoinPaymentIPNMiddleware,
    requestValidationMiddleware(postDepositCallbackSchemas),
    CoinPayment.depositCallback,
    responseValidationMiddleware(postDepositCallbackSchemas)
  )

coinPaymentRoutes
  .route('/withdraw-callback')
  .post(
    contextMiddleware(true),
    validateCoinPaymentIPNMiddleware,
    requestValidationMiddleware(postWithdrawCallbackSchemas),
    CoinPayment.withdrawCallback,
    responseValidationMiddleware(postWithdrawCallbackSchemas)
  )

export default coinPaymentRoutes
