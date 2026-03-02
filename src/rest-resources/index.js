import axios from 'axios'
import bodyParser from 'body-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import config from '../configs/app.config'
import i18n from '../libs/i18n'
import routes from '../rest-resources/routes'
import errorHandlerMiddleware from './middlewares/errorHandler.middleware'

// Set global axios defaults to prevent hanging requests (no timeout = infinite wait)
axios.defaults.timeout = 15000 // 15 seconds

const app = express()

app.use(i18n.init)

app.use(helmet())

app.use(bodyParser.urlencoded({ extended: true }))

app.use(bodyParser.json({
  verify: (req, res, buf) => {
    req.rawBody = buf // keep raw body as Buffer for signature verification
  }
}))

// Skip morgan logging in production to reduce I/O overhead; skip health-check noise in other envs
if (config.get('env') !== 'production' || config.get('env') !== 'staging') {
  app.use(morgan('tiny', {
    skip: (req) => req.url === '/health' || req.url === '/api/health'
  }))
}

// CORS Configuration
const corsOptions = {
  credentials: true,
  origin: '*',
  methods: ['GET, POST, PUT, PATCH, DELETE'],
  mode: 'no-cors'
}

app.use(cors(corsOptions))

app.use(routes)

app.use(async (req, res) => {
  res.status(404).json({ status: 'Not Found' })
})

app.use(errorHandlerMiddleware)

export default app
