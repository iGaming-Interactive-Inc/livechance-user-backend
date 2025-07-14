import express from 'express'
import SponsorController from '../../../controllers/sponsor.controller'
import contextMiddleware from '../../../middlewares/context.middleware'
import requestValidationMiddleware from '../../../middlewares/requestValidation.middleware'
import responseValidationMiddleware from '../../../middlewares/responseValidation.middleware'

const sponsorRoutes = express.Router()

const getSponsorSchemas = {
  responseSchema: {
    default: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { $ref: '/adSponsor.json#/properties/id' },
          name: { $ref: '/adSponsor.json#/properties/name' },
          imageUrl: { $ref: '/adSponsor.json#/properties/imageUrl' },
          redirectUrl: { $ref: '/adSponsor.json#/properties/redirectUrl' },
          enabled: { $ref: '/adSponsor.json#/properties/enabled' },
          createdAt: { $ref: '/adSponsor.json#/properties/createdAt' },
          updatedAt: { $ref: '/adSponsor.json#/properties/updatedAt' }
        }
      }
    }
  }
}

sponsorRoutes
  .route('/list')
  .get(
    contextMiddleware(false),
    requestValidationMiddleware(),
    SponsorController.getAllSponsors,
    responseValidationMiddleware(getSponsorSchemas)
  )

export default sponsorRoutes
