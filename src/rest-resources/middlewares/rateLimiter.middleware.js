import { rateLimit } from 'express-rate-limit'

/**
 *
 * @memberof Rest Middleware
 * @export
 * @name rateLimiterMiddleware
 * @param {*} req
 * @param {*} res
 * @param {*} next
 */
export function rateLimiterMiddleware (max, windowMs) {
  const rateLimiter = rateLimit({
    windowMs: windowMs * 60000,
    max: max,
    message: 'Too many requests, please try again later',
    headers: true
  })
  return async function createRateLimit (req, res, next) {
    rateLimiter(req, res, next)
  }
}
