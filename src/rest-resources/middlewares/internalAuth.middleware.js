/**
 * Internal service authentication middleware.
 * Verifies requests from admin-backend using a shared INTERNAL_SERVICE_KEY.
 * Expects: Authorization: Bearer {INTERNAL_SERVICE_KEY}
 */
const internalAuthMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      errors: [{ errorCode: 'UNAUTHORIZED', description: 'Missing or invalid authorization header' }]
    })
  }

  const token = authHeader.slice(7)
  const serviceKey = process.env.INTERNAL_SERVICE_KEY

  if (!serviceKey) {
    console.error('INTERNAL_SERVICE_KEY not configured')
    return res.status(500).json({
      errors: [{ errorCode: 'CONFIG_ERROR', description: 'Internal service key not configured' }]
    })
  }

  if (token !== serviceKey) {
    return res.status(401).json({
      errors: [{ errorCode: 'UNAUTHORIZED', description: 'Invalid service key' }]
    })
  }

  next()
}

export default internalAuthMiddleware
