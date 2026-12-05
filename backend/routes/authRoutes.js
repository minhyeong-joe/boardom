import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { getSession, logout, signIn, signUp } from '../controllers/authController.js'
import { logAuthEvent, logAuthRequest, sendAuthError } from '../auth/logging.js'

export const authRouter = express.Router()

const limitAuthAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => sendAuthError(res, 429, 'rateLimited'),
})

authRouter.use(logAuthRequest)
authRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method === 'POST') {
    const origin = req.get('origin')
    const protocol = process.env.NODE_ENV === 'production' ? 'https' : req.protocol
    const expectedOrigin = process.env.AUTH_ORIGIN || `${protocol}://${req.get('host')}`
    if ((origin && origin !== expectedOrigin) || req.get('sec-fetch-site') === 'cross-site') {
      return sendAuthError(res, 403, 'forbiddenOrigin')
    }
  }
  next()
})

authRouter.use(express.json({ limit: '4kb' }))
authRouter.post('/signup', limitAuthAttempts, signUp)
authRouter.post('/signin', limitAuthAttempts, signIn)
authRouter.get('/session', getSession)
authRouter.post('/logout', logout)

authRouter.use((error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.parse.failed') return sendAuthError(res, 400, 'invalidJson')
  if (error.type === 'entity.too.large') return sendAuthError(res, 413, 'requestTooLarge')
  logAuthEvent(res, 'error', 'auth.failure', { errorType: error.name })
  return sendAuthError(res, 500, 'authRequestFailed')
})
