import mongoose from 'mongoose'
import { friendshipPair } from '../models/Friendship.js'

export function parseFriendId(value) {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value)
    ? new mongoose.Types.ObjectId(value) : null
}

export function acceptedPair(viewerId, friendId) {
  return { pairKey: friendshipPair(viewerId, friendId), accepted: true }
}

export function notifySocial(req, userIds, event) {
  req.app.locals.friendsRealtime?.notify(userIds, event)
}

