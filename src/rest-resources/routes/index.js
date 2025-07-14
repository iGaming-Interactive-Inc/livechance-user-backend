import express from 'express'
import apiRouter from './api'
import onHealthCheck from '../../libs/onHealthCheck'
import databaseFieldCheckMiddleware from '../middlewares/databaseFieldCheck.middleware'
import isWebSiteUpOrNotRoutes from '../routes/api/v1/isWebSiteUpOrNot.routes'

const router = express.Router()

router.use('/isWebSiteUp', isWebSiteUpOrNotRoutes)
router.use('/api', databaseFieldCheckMiddleware, apiRouter)
router.get('/health-check', async (_, res) => {
  try {
    const response = await onHealthCheck()
    res.json(response)
  } catch (error) {
    res.status(503)
    res.send()
  }
})

export default router
