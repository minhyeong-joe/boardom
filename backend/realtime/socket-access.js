import { randomBytes } from 'node:crypto'
import { findActiveSessionById, tokenHash } from '../auth/sessions.js'
import User from '../models/User.js'

const TICKET_LIFETIME_MS = 30_000

export function createSocketAccess({
  findSession = findActiveSessionById,
  findUser = (userId) => User.findById(userId).select('username displayName avatarId'),
  now = Date.now,
} = {}) {
  const tickets = new Map()
  const bindings = new Set()

  function removeTicket(key, entry) {
    clearTimeout(entry.timer)
    tickets.delete(key)
  }

  function revoke(matches) {
    for (const [key, entry] of tickets) {
      if (matches(entry)) removeTicket(key, entry)
    }
    for (const binding of bindings) {
      if (matches(binding)) binding.disconnect()
    }
  }

  return {
    async issue(sessionId) {
      if (!sessionId) return null
      const session = await findSession(sessionId)
      if (!session) return null
      const userId = session.userId.toString()
      const user = await findUser(userId)
      const issuedAt = now()
      const lifetime = Math.min(TICKET_LIFETIME_MS, session.expiresAt.getTime() - issuedAt)
      if (!user?.displayName || lifetime <= 0) return null

      const ticket = randomBytes(32).toString('base64url')
      const key = tokenHash(ticket)
      const entry = { sessionId, userId, expiresAt: issuedAt + lifetime }
      entry.timer = setTimeout(() => tickets.delete(key), lifetime).unref()
      tickets.set(key, entry)
      return ticket
    },

    async resolveIdentity(socket) {
      const { ticket } = socket.handshake.auth
      if (typeof ticket !== 'string' || !/^[\w-]{43}$/.test(ticket)) return null
      const key = tokenHash(ticket)
      const entry = tickets.get(key)
      if (!entry) return null
      removeTicket(key, entry)
      if (entry.expiresAt <= now()) return null

      // Track the socket before reading the session so revocation covers pending handshakes.
      const { sessionId, userId } = entry
      let expiryTimer
      const binding = {
        sessionId,
        userId,
        disconnect() {
          cleanup()
          if (socket.connected) socket.disconnect()
          else socket.conn.close()
        },
      }
      function cleanup() {
        bindings.delete(binding)
        clearTimeout(expiryTimer)
        socket.off('disconnect', cleanup)
        socket.conn.off('close', cleanup)
      }
      bindings.add(binding)
      socket.once('disconnect', cleanup)
      socket.conn.once('close', cleanup)

      try {
        const session = await findSession(sessionId)
        const user = session?.userId.toString() === userId ? await findUser(userId) : null
        const remaining = session ? session.expiresAt.getTime() - now() : 0
        if (!user?.displayName || remaining <= 0 || !bindings.has(binding)) {
          cleanup()
          return null
        }
        expiryTimer = setTimeout(binding.disconnect, remaining).unref()
        return { userId, username: user.username, displayName: user.displayName, avatarId: user.avatarId }
      } catch (error) {
        cleanup()
        throw error
      }
    },

    revokeSession(sessionId) {
      revoke((entry) => entry.sessionId === sessionId)
    },

    revokeUser(userId, exceptSessionId) {
      revoke((entry) => entry.userId === userId && entry.sessionId !== exceptSessionId)
    },
  }
}
