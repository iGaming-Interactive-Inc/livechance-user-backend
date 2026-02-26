import express from 'express'
import atomicRouletteRoutes from './atomicRoulette.routes'
import blackJackGameRoutes from './blackJackGame.routes'
import bonusRoutes from './bonus.routes'
import coinPaymentRoutes from './coinPayment.routes'
import commonGameRoutes from './commonGame.routes'
import crashGameRoutes from './crashGame.routes'
import cryptoPayRoutes from './cryptoPay.routes'
import demoRoutes from './demo.routes'
import diceGameRoutes from './diceGame.routes'

import userHostRoutes from './hostUser.routes'
import kycVerificationRoutes from './kycVerification.routes'
import rouletteGameRoutes from './rouletteGame.routes'
import sponsorRoutes from './sponsor.routes'
import st8CasinoRoutes from './st8Casino.routes'
import systemRoutes from './system.routes'
import userRoutes from './user.routes'
import vegasSoftwareRoutes from './vegasSoftware.routes'
import tequityOriginalsRoutes from './tequityOriginals.routes'
import walletRoutes from './wallet.routes'
import breezeCashRoutes from './brezzeCash.routes'
import internalBreezeRoutes from './internalBreeze.routes'
import sweepPackageRoutes from './sweepPackage.routes'
import redemptionRoutes from './redemption.routes'
import contentModerationRoutes from '../../../routes/contentModeration.routes'
import reportingRoutes from './reporting.routes'
import streamerWalletRoutes from './streamerWallet.routes'
import betBehindRoutes from './betBehind.routes'

const v1Router = express.Router()

v1Router.use('/demo', demoRoutes)
v1Router.use('/user', userRoutes)
v1Router.use('/bonus', bonusRoutes)
v1Router.use('/wallet', walletRoutes)
v1Router.use('/system', systemRoutes)
v1Router.use('/sponsor', sponsorRoutes)
v1Router.use('/dice-game', diceGameRoutes)
v1Router.use('/crash-game', crashGameRoutes)
v1Router.use('/common-game', commonGameRoutes)
v1Router.use('/coin-payment', coinPaymentRoutes)
v1Router.use('/blackjack-game', blackJackGameRoutes)
v1Router.use('/roulette-game', rouletteGameRoutes)
v1Router.use('/st8', st8CasinoRoutes)
v1Router.use('/kyc-verification', kycVerificationRoutes)
v1Router.use('/crypto-pay', cryptoPayRoutes)

v1Router.use('/atomic-roulette', atomicRouletteRoutes)
v1Router.use('/user-host', userHostRoutes)
v1Router.use('/vegas-software', vegasSoftwareRoutes)
v1Router.use('/tequity-originals', tequityOriginalsRoutes)
v1Router.use('/breeze', breezeCashRoutes)
v1Router.use('/internal/breeze', internalBreezeRoutes)
v1Router.use('/sweep-package', sweepPackageRoutes)
v1Router.use('/redemption', redemptionRoutes)
v1Router.use('/content-moderation', contentModerationRoutes)
v1Router.use('/reporting', reportingRoutes)
v1Router.use('/streamer-wallet', streamerWalletRoutes)
v1Router.use('/bet-behind', betBehindRoutes)

export default v1Router
