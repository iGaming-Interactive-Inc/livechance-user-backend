// import config from "../../configs/app.config"
// import { createWebHookSignature } from '../../helpers/cryptoPaySignature.helper'

// export function validateCoinPaymentIPNMiddleware (req, res, next) {
//   const method = req.method
//   // const url = `${appConfig.app.userBeUrl}/api/v1/payment/coin-payments/webhook`
//   const cryptoPaySignature = req.headers['X-Cryptopay-Signature']
//   // const date = req.headers['x-coinpayments-timestamp']
//   const data = req.body

//   try {
//     const signature = validateHMACSignature(data)
//     console.log('our signature=', { message: signature })
//     console.log('cryptoPaySignature header=', { message: JSON.stringify(req.headers) })
//     if (cryptoPaySignature === signature) return next()
//     return next(errorTypes.HmacDoesNotMatchErrorType)
//     // return next() // need to debug later
//   } catch (e) {
//     return next(e)
//   }
// }
