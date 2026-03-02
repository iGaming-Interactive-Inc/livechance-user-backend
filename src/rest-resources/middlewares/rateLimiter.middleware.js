import { rateLimit } from 'express-rate-limit'

// Cache rate limiter instances by config to avoid re-creation on every request
const limiterCache = new Map()

/**
 *
 * @memberof Rest Middleware
 * @export
 * @name rateLimiterMiddleware
 * @param {number} max - Maximum number of requests
 * @param {number} windowMs - Window in minutes
 */
export function rateLimiterMiddleware (max, windowMs) {
  const cacheKey = `${max}:${windowMs}`

  if (!limiterCache.has(cacheKey)) {
    limiterCache.set(cacheKey, rateLimit({
      windowMs: windowMs * 60000,
      max: max,
      message: 'Too many requests, please try again later',
      headers: true
    }))
  }

  const rateLimiter = limiterCache.get(cacheKey)

  return async function createRateLimit (req, res, next) {
    rateLimiter(req, res, next)
  }
}
