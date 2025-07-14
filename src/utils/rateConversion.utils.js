// import config from '../configs/app.config'
import axios from 'axios'
// import { CONVERT_CURRENCY_FROM, CONVERT_CURRENCY_TO } from '../libs/constants'

export default async (currency, amount, primaryCurrency) => {
  const rateConversion = await axios.default.get(
    `https://business-sandbox.cryptopay.me/api/rates/${currency}/${primaryCurrency}`
  )
  // console.log(rateConversion.data.data.buy_rate * amount, '---------rateconversion------------------')
  // console.log(rateConversion, '---------rateconversion------------------')
  const amountInUsd = rateConversion.data.data.buy_rate * amount
  const amountInCrypto = amount
  return { currency, amountInCrypto, amountInUsd }
}
