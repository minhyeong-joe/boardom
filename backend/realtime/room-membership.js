import User from '../models/User.js'

// Room entry and display-name changes share this reservation across game namespaces.
const reservations = new Map()

export function reserveRoomOperation(userId) {
  const key = userId.toString()
  if (reservations.has(key)) return null

  const release = () => {
    if (reservations.get(key) === release) reservations.delete(key)
  }
  reservations.set(key, release)
  return release
}

export async function acquireRoomMembership(userId) {
  const release = reserveRoomOperation(userId)
  if (!release) return null

  try {
    const user = await User.findById(userId).select('displayName avatarId')
    if (user?.displayName) return { user, release }
    release()
    return null
  } catch (error) {
    release()
    throw error
  }
}
