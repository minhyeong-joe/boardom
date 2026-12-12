import mongoose from 'mongoose'
import { findActiveSession } from '../auth/sessions.js'
import { sendAuthError } from '../auth/logging.js'
import { isValidUsername } from '../auth/validation.js'
import { splendorRooms } from '../games/splendor/rooms.js'
import { codenamesRooms } from '../games/codenames/rooms.js'
import { secretHitlerRooms } from '../games/secret-hitler/rooms.js'
import { valeRooms } from '../games/vale-of-eternity/socket/store/rooms.js'
import User from '../models/User.js'
import { roomMemberIdentity } from './room-member.js'
import { roomMembers } from './rooms/store.js'

export function findRoomPeer(viewerId, targetId) {
  if (typeof targetId !== 'string' || !mongoose.isObjectIdOrHexString(targetId)) return null
  const viewer = viewerId.toString()
  const room = valeRooms.getRoomByUserId(viewer) ?? splendorRooms.getRoomByUserId(viewer)
    ?? codenamesRooms.getRoomByUserId(viewer) ?? secretHitlerRooms.getRoomByUserId(viewer)
  if (!room) return null
  const userId = new mongoose.Types.ObjectId(targetId)
  const member = roomMembers(room).find((entry) => entry.userId === userId.toHexString())
  return member ? {
    userId,
    identity: roomMemberIdentity({ ...member, displayName: member.username }),
  } : null
}

export async function getRoomPlayerProfile(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')

  const peer = findRoomPeer(session.userId, req.params.userId)
  if (!peer) return sendAuthError(res, 404, 'playerNotFound')
  const account = await User.findById(peer.userId, { username: 1, provider: 1 }).lean()
  if (!account || !findRoomPeer(session.userId, req.params.userId)) {
    return sendAuthError(res, 404, 'playerNotFound')
  }
  res.json({
    ...peer.identity,
    username: account.provider === 'Boardom' && isValidUsername(account.username) ? account.username : null,
  })
}
