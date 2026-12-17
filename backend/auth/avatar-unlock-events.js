import { EventEmitter } from 'node:events'

export const avatarUnlockEvents = new EventEmitter()

export function publishAvatarUnlocks(userId, ids, matchId) {
  if (ids.length > 0) avatarUnlockEvents.emit('unlocked', String(userId), { ids, matchId })
}

export function publishAvatarSeen(userId, avatarId) {
  avatarUnlockEvents.emit('seen', String(userId), avatarId)
}
