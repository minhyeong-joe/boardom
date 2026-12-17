import express from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  changePassword, createSocketTicket, deleteAccount, getGoogleConfig, getSession, logout, markAvatarSeen, setUpDisplayName,
  signIn, signInWithGoogle, signUp, updateProfile,
} from '../controllers/authController.js'
import { logAuthEvent, logAuthRequest, sendAuthError } from '../auth/logging.js'
import { getMatchHistoryDetail, listMatchHistory } from '../matches/history.js'
import { getRoomPlayerProfile } from '../realtime/room-profile.js'
import { listFriends, markFriendRequestsSeen, removeFriend, respondToFriendRequest, sendFriendRequest, updateFriendVisibility } from '../auth/friends.js'
import { listDirectMessages, markDirectMessagesRead, sendDirectMessage } from '../auth/direct-messages.js'
import { respondToFriendRoomRequest, sendFriendRoomRequest } from '../auth/friend-room-requests.js'

export const authRouter = express.Router()

const limitAuthAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Use Express's trusted X-Forwarded-For path and ignore the separate Forwarded header.
  validate: { forwardedHeader: false },
  handler: (_req, res) => sendAuthError(res, 429, 'rateLimited'),
})

const limitFriendRequests = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  validate: { forwardedHeader: false },
  handler: (_req, res) => sendAuthError(res, 429, 'rateLimited'),
})
const limitDirectMessages = rateLimit({
  windowMs: 60_000,
  limit: 90,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  validate: { forwardedHeader: false },
  handler: (_req, res) => sendAuthError(res, 429, 'rateLimited'),
})

authRouter.use(logAuthRequest)
authRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method === 'POST') {
    const origin = req.get('origin')
    const protocol = process.env.NODE_ENV === 'production' ? 'https' : req.protocol
    const requestOrigin = `${protocol}://${req.get('host')}`
    const forbidden = origin
      ? origin !== req.app.locals.authOrigin && origin !== requestOrigin
      : req.get('sec-fetch-site') === 'cross-site'
    if (forbidden) {
      return sendAuthError(res, 403, 'forbiddenOrigin')
    }
  }
  next()
})

authRouter.use(express.json({ limit: '4kb' }))
authRouter.post('/signup', limitAuthAttempts, signUp)
authRouter.post('/signin', limitAuthAttempts, signIn)
authRouter.get('/google/config', getGoogleConfig)
authRouter.post('/google', limitAuthAttempts, signInWithGoogle)
authRouter.get('/session', getSession)
authRouter.get('/players/:userId', getRoomPlayerProfile)
authRouter.get('/match-history', listMatchHistory)
authRouter.get('/match-history/:matchId', getMatchHistoryDetail)
authRouter.get('/friends', listFriends)
authRouter.post('/friends/requests', limitFriendRequests, sendFriendRequest)
authRouter.post('/friends/requests/:requestId', limitFriendRequests, respondToFriendRequest)
authRouter.post('/friends/visibility', limitFriendRequests, updateFriendVisibility)
authRouter.post('/friends/seen', markFriendRequestsSeen)
authRouter.post('/friends/:friendId/remove', limitFriendRequests, removeFriend)
authRouter.get('/friends/:friendId/messages', listDirectMessages)
authRouter.post('/friends/:friendId/messages', limitDirectMessages, sendDirectMessage)
authRouter.post('/friends/:friendId/messages/read', markDirectMessagesRead)
authRouter.post('/friends/room-requests', limitFriendRequests, sendFriendRoomRequest)
authRouter.post('/friends/room-requests/:requestId', limitFriendRequests, respondToFriendRoomRequest)
authRouter.post('/socket-ticket', createSocketTicket)
authRouter.post('/setup-display-name', limitAuthAttempts, setUpDisplayName)
authRouter.post('/profile', limitAuthAttempts, updateProfile)
authRouter.post('/avatars/seen', markAvatarSeen)
authRouter.post('/profile/password', limitAuthAttempts, changePassword)
authRouter.post('/profile/delete', limitAuthAttempts, deleteAccount)
authRouter.post('/logout', logout)

authRouter.use((error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.parse.failed') return sendAuthError(res, 400, 'invalidJson')
  if (error.type === 'entity.too.large') return sendAuthError(res, 413, 'requestTooLarge')
  logAuthEvent(res, 'error', 'auth.failure', { errorType: error.name })
  return sendAuthError(res, 500, 'authRequestFailed')
})
