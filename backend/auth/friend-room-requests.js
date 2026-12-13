import mongoose from 'mongoose'
import FriendRoomRequest from '../models/FriendRoomRequest.js'
import Friendship from '../models/Friendship.js'
import User from '../models/User.js'
import { findAccountRoom, findRoom, roomHasSeat } from '../realtime/room-directory.js'
import { roomMembers } from '../realtime/rooms/store.js'
import { acceptedPair, notifySocial, parseFriendId } from './friend-access.js'
import { sendAuthError } from './logging.js'
import { findActiveSession } from './sessions.js'

const pendingMs = 15 * 60_000
const approvedMs = 2 * 60_000

const closed = { code: 'INVALID_INVITE', message: 'This invitation is no longer available.' }
const full = { code: 'ROOM_FULL', message: 'Room is full. Spectators are not allowed.' }

function roomError(room, userId) {
  if (!room || room.kickedPlayers.has(String(userId))) return closed
  if (!roomHasSeat(room) && !room.allowSpectators) return full
}

function sameRoomAccess(room, record) {
  return !!room && room.accessRevision === record.accessRevision && roomMembers(room).some((member) =>
    member.userId === String(record.ownerId) && member.visitId === record.ownerVisitId
    && (!member.membership || member.membership.isActive()))
}

function admission(record) {
  return { id: String(record._id), gameId: record.gameId, roomId: record.roomId }
}

export function removeFriendRoomRequests(userId, transaction) {
  return FriendRoomRequest.deleteMany({ $or: [{ requesterId: userId }, { targetId: userId }] }, { session: transaction })
}

export async function listFriendRoomRequests(userId, identities, acceptedFriendshipIds) {
  if (!acceptedFriendshipIds.length) return { roomRequests: [], pendingRoomRequests: [] }
  const rows = await FriendRoomRequest.find({
    expiresAt: { $gt: new Date() },
    friendshipId: { $in: acceptedFriendshipIds },
    $or: [
      { targetId: userId, state: 'pending' },
      { requesterId: userId, state: 'pending' },
      { joinerId: userId, state: 'approved' },
    ],
  }).sort({ createdAt: -1, _id: -1 }).lean()
  const roomRequests = []
  const pendingRoomRequests = []
  for (const record of rows) {
    if (!sameRoomAccess(findRoom(record.gameId, record.roomId), record)) continue
    const outgoing = record.requesterId.equals(userId)
    const friendId = String(outgoing ? record.targetId : record.requesterId)
    if (outgoing && record.state === 'pending') {
      pendingRoomRequests.push({ kind: record.kind, friendId })
      continue
    }
    const sender = identities.get(friendId)
    if (!sender) continue
    roomRequests.push({
      id: String(record._id), kind: record.kind, state: record.state, sender,
      gameId: record.gameId, sentAt: (record.approvedAt ?? record.createdAt).getTime(), seen: !!record.seenAt,
      ...(record.state === 'approved' && { admission: admission(record) }),
    })
  }
  return { roomRequests, pendingRoomRequests }
}

export async function sendFriendRoomRequest(req, res) {
  const friendId = parseFriendId(req.body?.friendId)
  const kind = req.body?.kind
  if (!friendId || (kind !== 'invite' && kind !== 'join')) return sendAuthError(res, 400, 'invalidFriendRequest')
  const result = await mongoose.connection.transaction(async (transaction) => {
    const session = await findActiveSession(req, transaction)
    if (!session) return { error: 'sessionUnavailable', status: 401 }
    const requesterId = session.userId
    const pair = await Friendship.findOneAndUpdate(acceptedPair(requesterId, friendId),
      { $inc: { activityRevision: 1 } }, { session: transaction, timestamps: false }).lean()
    if (!pair) return { error: 'playerNotFound', status: 404 }
    const ownerId = kind === 'invite' ? requesterId : friendId
    const joinerId = kind === 'invite' ? friendId : requesterId
    if (kind === 'join' && await User.exists({ _id: ownerId, appearOffline: true }).session(transaction)) {
      return { error: 'friendRoomUnavailable', status: 404 }
    }
    const activity = findAccountRoom(ownerId)
    if (!activity?.member.isConnected) return { error: 'friendRoomUnavailable', status: 404 }
    const { room, gameId, member } = activity
    const error = roomError(room, joinerId)
    if (error) return { error: error.code, status: 409 }
    if (findAccountRoom(joinerId)?.room === room) return { error: 'ALREADY_IN_ROOM', status: 409 }
    const now = new Date()
    const roomScope = { gameId, roomId: room.id, ownerId, ownerVisitId: member.visitId, accessRevision: room.accessRevision }
    const key = [pair._id, kind, requesterId, roomScope.roomId, roomScope.ownerVisitId, roomScope.accessRevision].join(':')
    const previous = await FriendRoomRequest.findOne({ key, expiresAt: { $gt: now } }).session(transaction).lean()
    if (!sameRoomAccess(findRoom(gameId, room.id), roomScope)) return { error: 'friendRoomUnavailable', status: 404 }
    if (previous) return { record: previous, created: false }
    const [record] = await FriendRoomRequest.create([{
      ...roomScope, key, friendshipId: pair._id, requesterId, targetId: friendId, joinerId, kind,
      expiresAt: new Date(now.getTime() + pendingMs),
    }], { session: transaction })
    return { record, created: true }
  })
  if (result.error) return sendAuthError(res, result.status, result.error)
  const id = String(result.record._id)
  if (result.created) notifySocial(req, [friendId], { kind: 'request', id })
  return res.json({ id, state: result.record.state })
}

export async function respondToFriendRoomRequest(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const id = parseFriendId(req.params.requestId)
  if (!id || typeof req.body?.accepted !== 'boolean') return sendAuthError(res, 400, 'invalidFriendRequest')
  const active = { _id: id, expiresAt: { $gt: new Date() } }
  if (!req.body.accepted) {
    const declined = await FriendRoomRequest.findOneAndDelete({
      ...active, $or: [{ targetId: session.userId, state: 'pending' }, { joinerId: session.userId, state: 'approved' }],
    }).lean()
    if (declined) notifySocial(req, [declined.requesterId, declined.targetId])
    return res.status(204).end()
  }
  const request = { ...active, targetId: session.userId }
  const record = await FriendRoomRequest.findOne(request).lean()
  if (!record || !await Friendship.exists({ _id: record.friendshipId, accepted: true })) {
    return sendAuthError(res, 404, 'friendRoomUnavailable')
  }
  const room = findRoom(record.gameId, record.roomId)
  if (!sameRoomAccess(room, record)) return sendAuthError(res, 404, 'friendRoomUnavailable')
  const error = roomError(room, record.joinerId)
  if (error) return sendAuthError(res, 409, error.code)
  if (record.state === 'pending') {
    const approvedAt = new Date()
    const update = await FriendRoomRequest.updateOne({ ...request, state: 'pending' }, {
      $set: { state: 'approved', approvedAt, expiresAt: new Date(approvedAt.getTime() + approvedMs) },
      $unset: { seenAt: 1 },
    })
    if (update.modifiedCount) {
      notifySocial(req, [record.targetId])
      notifySocial(req, [record.requesterId], record.kind === 'join' ? { kind: 'request', id: String(record._id) } : { kind: 'list' })
    }
    else if (!await FriendRoomRequest.exists({ ...request, state: 'approved' })) {
      return sendAuthError(res, 404, 'friendRoomUnavailable')
    }
  }
  return res.json(record.joinerId.equals(session.userId) ? { admission: admission(record) } : {})
}

export async function authorizeFriendRoomJoin(gameId, roomId, userId, grantId) {
  const id = parseFriendId(grantId)
  if (!id || typeof roomId !== 'string') return { error: closed }
  const record = await FriendRoomRequest.findOne({
    _id: id, gameId, roomId, joinerId: userId, state: 'approved', expiresAt: { $gt: new Date() },
  }).lean()
  if (!record || !await Friendship.exists({ _id: record.friendshipId, accepted: true })) return { error: closed }
  const validate = (room) => {
    if (record.expiresAt <= new Date() || !sameRoomAccess(room, record)) return closed
    return roomError(room, userId)
  }
  const error = validate(findRoom(gameId, roomId))
  return error ? { error } : {
    validate,
    async consume() {
      await FriendRoomRequest.deleteOne({ _id: id, joinerId: userId })
    },
  }
}
