import Friendship from '../models/Friendship.js'
import User from '../models/User.js'
import { findAccountRoom, roomHasSeat } from './room-directory.js'
import { AVATARS_UNLOCKED_EVENT, AVATAR_SEEN_EVENT } from '../../shared/avatars.mjs'
import { avatarUnlockEvents } from '../auth/avatar-unlock-events.js'

export function friendPresence(user, realtime) {
  if (user.appearOffline) return { status: 'offline' }
  const activity = findAccountRoom(user._id)
  if (activity?.member.isConnected || realtime?.online(user._id)) {
    if (!activity) return { status: 'online' }
    const { gameId, room } = activity
    return {
      status: room.status === 'waiting' ? 'waiting' : 'inGame',
      gameId,
      roomJoin: roomHasSeat(room) || room.allowSpectators ? 'available' : 'full',
    }
  }
  return { status: 'offline' }
}

export function registerFriendsSockets(namespace, resolveIdentity) {
  const connected = new Map()
  let checking = false
  const notify = (userIds, event = { kind: 'list' }) => {
    for (const id of new Set(userIds.map(String))) namespace.to(id).emit('friends:changed', event)
  }
  const notifyAvatars = (userId, notice) => namespace.to(userId).emit(AVATARS_UNLOCKED_EVENT, notice)
  const notifyAvatarSeen = (userId, avatarId) => namespace.to(userId).emit(AVATAR_SEEN_EVENT, avatarId)
  avatarUnlockEvents.on('unlocked', notifyAvatars)
  avatarUnlockEvents.on('seen', notifyAvatarSeen)

  async function notifyFriends(userId) {
    const friendships = await Friendship.find({ members: userId, accepted: true }, { members: 1 }).lean()
    notify(friendships.flatMap(({ members }) => members).filter((id) => id.toString() !== String(userId)))
  }

  const realtime = {
    notify,
    notifyFriends,
    online: (userId) => connected.has(String(userId)),
  }

  namespace.use(async (socket, next) => {
    try {
      const identity = await resolveIdentity(socket)
      if (!identity?.userId || !identity.displayName) return next(new Error('UNAUTHORIZED'))
      socket.data.userId = identity.userId
      next()
    } catch {
      next(new Error('UNAUTHORIZED'))
    }
  })

  async function notifyVisiblePresence(userId) {
    const account = await User.findById(userId, { appearOffline: 1 }).lean()
    if (account && !account.appearOffline) await notifyFriends(userId)
  }

  function publishPresence(userId) {
    void notifyVisiblePresence(userId).catch((error) => {
      console.warn(JSON.stringify({ time: new Date().toISOString(), event: 'friends.presence_failed', errorType: error.name }))
    })
  }

  namespace.on('connection', (socket) => {
    const { userId } = socket.data
    const existing = connected.get(userId)
    const entry = existing ?? { sockets: 0, signature: undefined }
    entry.sockets++
    connected.set(userId, entry)
    socket.join(userId)
    if (!existing) {
      entry.signature = JSON.stringify(friendPresence({ _id: userId }, realtime))
      publishPresence(userId)
    }

    socket.once('disconnect', () => {
      if (--entry.sockets || connected.get(userId) !== entry) return
      connected.delete(userId)
      publishPresence(userId)
    })
  })

  // Room state lives in the game stores. Compare its public presence fields in one pass.
  const timer = setInterval(async () => {
    if (checking) return
    checking = true
    try {
      const changes = []
      for (const [userId, entry] of connected) {
        const signature = JSON.stringify(friendPresence({ _id: userId }, realtime))
        if (entry.signature && entry.signature !== signature) changes.push(notifyVisiblePresence(userId))
        entry.signature = signature
      }
      const outcomes = await Promise.allSettled(changes)
      if (outcomes.some(({ status }) => status === 'rejected')) {
        console.warn(JSON.stringify({ time: new Date().toISOString(), event: 'friends.presence_failed' }))
      }
    } finally {
      checking = false
    }
  }, 2_000).unref()
  namespace.server.httpServer.once('close', () => {
    avatarUnlockEvents.off('unlocked', notifyAvatars)
    avatarUnlockEvents.off('seen', notifyAvatarSeen)
    clearInterval(timer)
    connected.clear()
  })

  return realtime
}
