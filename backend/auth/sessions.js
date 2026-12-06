import { createHash } from 'node:crypto'
import AuthSession from '../models/AuthSession.js'

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function requestSessionId(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)boardom_session=([\w-]{43})(?:;|$)/)?.[1]
  return token ? tokenHash(token) : undefined
}

export async function findActiveSessionById(id, transaction = null) {
  if (!id) return null
  return AuthSession.findOne({ _id: id, expiresAt: { $gt: new Date() } }).session(transaction)
}

export function findActiveSession(req, transaction = null) {
  return findActiveSessionById(requestSessionId(req), transaction)
}
