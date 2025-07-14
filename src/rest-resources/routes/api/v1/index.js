import express from 'express'
import demoRoutes from './demo.routes'
import userRoutes from './user.routes'
import bonusRoutes from './bonus.routes'
import walletRoutes from './wallet.routes'
import systemRoutes from './system.routes'
import sponsorRoutes from './sponsor.routes'
import diceGameRoutes from './diceGame.routes'
import crashGameRoutes from './crashGame.routes'
import commonGameRoutes from './commonGame.routes'
import coinPaymentRoutes from './coinPayment.routes'
import blackJackGameRoutes from './blackJackGame.routes'
import rouletteGameRoutes from './rouletteGame.routes'
import st8CasinoRoutes from './st8Casino.routes'
import kycVerificationRoutes from './kycVerification.routes'
import cryptoPayRoutes from './cryptoPay.routes'
import hostRoutes from './host.routes'
import atomicRouletteRoutes from './atomicRoulette.routes'
import userHostRoutes from './hostUser.routes'

const v1Router = express.Router()

v1Router.use('/st8', st8CasinoRoutes)
v1Router.use('/roulette-game', rouletteGameRoutes)
v1Router.use('/black-jack-game', blackJackGameRoutes)
v1Router.use('/coin-payment', coinPaymentRoutes)
v1Router.use('/common-game', commonGameRoutes)
v1Router.use('/crash-game', crashGameRoutes)
v1Router.use('/dice-game', diceGameRoutes)
v1Router.use('/sponsor', sponsorRoutes)
v1Router.use('/system', systemRoutes)
v1Router.use('/wallet', walletRoutes)
v1Router.use('/bonus', bonusRoutes)
v1Router.use('/user', userRoutes)
v1Router.use('/demo', demoRoutes)
v1Router.use('/kyc-verification', kycVerificationRoutes)
v1Router.use('/cryptopay', cryptoPayRoutes)
v1Router.use('/host', hostRoutes)
v1Router.use('/atomic-roulette', atomicRouletteRoutes)
v1Router.use('/user-host', userHostRoutes)
export default v1Router
