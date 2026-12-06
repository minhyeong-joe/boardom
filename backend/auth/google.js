import { OAuth2Client } from 'google-auth-library'
import User, { claimDisplayName, DisplayNameTakenError } from '../models/User.js'
import { isValidDisplayName } from './validation.js'

const google = new OAuth2Client()

export function googleClientId() {
  return process.env.GOOGLE_CLIENT_ID?.trim() || null
}

export async function verifyGoogleIdentity(credential, audience) {
  const ticket = await google.verifyIdToken({ idToken: credential, audience })
  const identity = ticket.getPayload()
  if (!identity?.sub || !identity.email || identity.email_verified !== true) return null
  return {
    subject: identity.sub,
    email: identity.email.trim().toLowerCase(),
    username: identity.name?.trim() || identity.sub,
  }
}

export async function findOrCreateGoogleAccount({ subject, email, username }) {
  const filter = { provider: 'Google', googleSubject: subject }
  const existing = await User.findOne(filter)
  if (existing) return { account: await syncGoogleUsername(existing, username), created: false }

  try {
    const account = await User.create({ ...filter, email, username, passwordHash: null })
    return { account, created: true }
  } catch (error) {
    if (error.code !== 11000) throw error
    const concurrentAccount = await User.findOne(filter)
    if (concurrentAccount) {
      return { account: await syncGoogleUsername(concurrentAccount, username), created: false }
    }
    if (error.keyPattern?.email) return { account: null, created: false }
    throw error
  }
}

async function syncGoogleUsername(account, username) {
  if (account.$isDefault('displayName')) {
    const migrated = await migrateLegacyGoogleAccount(account, username)
    if (migrated) return migrated
  } else if (account.username === username) {
    return account
  }

  return User.findOneAndUpdate(
    { _id: account.id, provider: 'Google' },
    { $set: { username } },
    { returnDocument: 'after' },
  )
}

export async function migrateLegacyGoogleAccount(account, username) {
  // A missing field denotes legacy data. A stored null denotes pending setup.
  const filter = { _id: account.id, provider: 'Google', displayName: { $exists: false } }
  if (isValidDisplayName(account.username ?? '')) {
    try {
      return await claimDisplayName(filter, { username, displayName: account.username })
    } catch (error) {
      if (!(error instanceof DisplayNameTakenError)) throw error
    }
  }
  return User.findOneAndUpdate(
    filter,
    { $set: { username, displayName: null } },
    { returnDocument: 'after' },
  )
}
