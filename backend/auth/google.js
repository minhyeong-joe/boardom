import { OAuth2Client } from 'google-auth-library'
import User from '../models/User.js'

const google = new OAuth2Client()

export function googleClientId() {
  return process.env.GOOGLE_CLIENT_ID?.trim() || null
}

export async function verifyGoogleIdentity(credential, audience) {
  const ticket = await google.verifyIdToken({ idToken: credential, audience })
  const identity = ticket.getPayload()
  if (!identity?.sub || !identity.email || identity.email_verified !== true) return null
  return { subject: identity.sub, email: identity.email.trim().toLowerCase() }
}

export async function findOrCreateGoogleAccount({ subject, email }) {
  const filter = { provider: 'Google', googleSubject: subject }
  const existing = await User.findOne(filter)
  if (existing) return { account: existing, created: false }

  try {
    const account = await User.create({ ...filter, email, passwordHash: null })
    return { account, created: true }
  } catch (error) {
    if (error.code !== 11000) throw error
    const concurrentAccount = await User.findOne(filter)
    if (concurrentAccount) return { account: concurrentAccount, created: false }
    if (error.keyPattern?.email) return { account: null, created: false }
    throw error
  }
}
