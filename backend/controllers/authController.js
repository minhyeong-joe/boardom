import { createHash, randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import AuthSession from '../models/AuthSession.js'
import User from '../models/User.js'
import { hashPassword, verifyPassword } from '../auth/passwords.js'
import { logAuthEvent, sendAuthError } from '../auth/logging.js'

const cookieName = 'boardom_session'
const sessionLifetime = 7 * 24 * 60 * 60 * 1000

function cookieOptions(req) {
  return {
    httpOnly: true,
    secure: req.secure || process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  }
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex')
}

function requestSessionId(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)boardom_session=([\w-]{43})(?:;|$)/)?.[1]
  return token ? tokenHash(token) : undefined
}

function userResponse({ id, username, email, provider, createdAt, lastSignIn }) {
  return { id, username, email, provider, createdAt, lastSignIn }
}

function readCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  return { username, password }
}

export async function signUp(req, res) {
  const { username, password } = readCredentials(req.body)
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : ''

  if (!username || username.length > 64 || !email || email.length > 254 || password.length < 8 || password.length > 128) {
    return sendAuthError(res, 400, 'invalidRegistration')
  }

  try {
    const user = await User.create({ username, email, passwordHash: await hashPassword(password) })
    logAuthEvent(res, 'info', 'auth.user.created', { userId: user.id, provider: user.provider })
    return res.status(201).json({ user: userResponse(user) })
  } catch (error) {
    if (error.code === 11000) return sendAuthError(res, 409, 'accountExists')
    if (error instanceof mongoose.Error.ValidationError) {
      return sendAuthError(res, 400, 'invalidRegistration')
    }
    throw error
  }
}

export async function signIn(req, res) {
  const { username, password } = readCredentials(req.body)
  if (!username || username.length > 64 || !password || password.length > 128) {
    return sendAuthError(res, 401, 'invalidCredentials')
  }

  const account = await User.findOne({ username, provider: 'Boardom' }).select('+passwordHash')
  if (!await verifyPassword(password, account?.passwordHash)) {
    return sendAuthError(res, 401, 'invalidCredentials')
  }

  const token = randomBytes(32).toString('base64url')
  const previousSessionId = requestSessionId(req)
  const now = new Date()
  const user = await mongoose.connection.transaction(async (session) => {
    const updatedUser = await User.findOneAndUpdate(
      { _id: account.id, provider: 'Boardom', passwordHash: account.passwordHash },
      { $max: { lastSignIn: now } },
      { session, returnDocument: 'after' },
    )
    if (!updatedUser) return null

    await AuthSession.create([{
      _id: tokenHash(token),
      userId: updatedUser.id,
      expiresAt: new Date(now.getTime() + sessionLifetime),
    }], { session })
    if (previousSessionId) await AuthSession.deleteOne({ _id: previousSessionId }, { session })
    return updatedUser
  })

  if (!user) return sendAuthError(res, 401, 'invalidCredentials')
  res.cookie(cookieName, token, { ...cookieOptions(req), maxAge: sessionLifetime })
  logAuthEvent(res, 'info', 'auth.user.signed_in', { userId: user.id, provider: user.provider })
  return res.json({ user: userResponse(user) })
}

export async function getSession(req, res) {
  const id = requestSessionId(req)
  const session = id && await AuthSession.findOne({ _id: id, expiresAt: { $gt: new Date() } })
  const user = session && await User.findById(session.userId)
  res.locals.authOutcome = user ? 'authenticated' : 'anonymous'
  return res.json({ user: user ? userResponse(user) : null })
}

export async function logout(req, res) {
  const id = requestSessionId(req)
  const session = id && await AuthSession.findOneAndDelete({ _id: id })
  if (session) logAuthEvent(res, 'info', 'auth.user.signed_out', { userId: session.userId.toString() })
  res.locals.authOutcome = session ? 'sessionRevoked' : 'noSession'
  return res.clearCookie(cookieName, cookieOptions(req)).status(204).end()
}
