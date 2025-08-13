import axios from 'axios'
import { AccessDenied } from '../../libs/errorTypes'

const RADAR_SECRET_KEY = 'prj_test_pk_e58275a88a400569f22ab424b72ff002f9bfbf0b' // Set this in your env

export default async function geoBlockMiddleware (req, res, next) {
  try {
    const response = await axios.get(
      'https://api.radar.io/v1/geocode/ip',
      {
        headers: {
          Authorization: RADAR_SECRET_KEY
        }
      }
    )
    console.log(response, 'response from Radar API')
    const countryCode = response.data.address.countryCode
    const isProxy = response.data.proxy
    const allowedCountries = ['US', 'IN']
    const isAllowed = allowedCountries.includes(countryCode)
    if (!isAllowed || isProxy) {
      return next(AccessDenied)
    }

    next() // User is from US and not spoofing
  } catch (err) {
    console.log(err, 'Error in Radar IP check')
    console.error('Radar IP check failed:', err.message)
    return res.status(500).json({
      message: 'Location verification failed'
    })
  }
}
