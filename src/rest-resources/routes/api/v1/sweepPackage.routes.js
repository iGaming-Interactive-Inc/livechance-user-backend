import express from 'express'
import contextMiddleware from '../../../middlewares/context.middleware'
import authenticationMiddleWare from '../../../middlewares/authentication.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'
import { rateLimiterMiddleware } from '../../../middlewares/rateLimiter.middleware'
import SweepPackageController from '../../../controllers/sweepPackage.controller'

const getSweepPackagesSchema = {
  querySchema: {
    type: 'object',
    properties: {
      limit: { type: 'string', default: '10' },
      offset: { type: 'string', default: '0' },
    }
  },
}


const sweepPackageRoutes = express.Router()

// route ---> /sweep-package/list
sweepPackageRoutes
  .route('/list')
  .get(
    rateLimiterMiddleware(100, 15),
    contextMiddleware(false),
    authenticationMiddleWare,
    requestValidationMiddleware(getSweepPackagesSchema),
    SweepPackageController.getAllSweepPackages,
    responseValidationMiddleware()
  )

export default sweepPackageRoutes
