import mongoose from 'mongoose'
import { FRIEND_LIMIT } from '../../shared/friend-limit.mjs'
import Friendship, { friendshipPair } from '../models/Friendship.js'
import FriendRoomRequest from '../models/FriendRoomRequest.js'
import User, { displayNameCollation } from '../models/User.js'
import { friendPresence } from '../realtime/friends.js'
import { findRoomPeer } from '../realtime/room-profile.js'
import { roomMemberIdentity } from '../realtime/room-member.js'
import { logAuthEvent, sendAuthError } from './logging.js'
import { findActiveSession } from './sessions.js'
import { isValidDisplayName } from './validation.js'
import { acceptedPair, notifySocial, parseFriendId } from './friend-access.js'
import { removeDirectMessages } from './direct-messages.js'
import { listFriendRoomRequests, removeFriendRoomRequests } from './friend-room-requests.js'
import { awardFriendAvatar } from './avatar-unlocks.js'
import { publishAvatarUnlocks } from './avatar-unlock-events.js'

const publicFields = { displayName: 1, avatarId: 1 }

function publicIdentity(account) {
  return roomMemberIdentity({ ...account, userId: account._id.toString() })
}

function requestIds(ids) {
  return [{ requestId: { $in: ids } }, { requestId: { $exists: false }, _id: { $in: ids } }]
}

async function lockFriendAccounts(members, transaction) {
  // Serialize friendship creation and acceptance for both accounts, including concurrent requests with other peers.
  const result = await User.updateMany(
    { _id: { $in: members }, displayName: { $type: 'string' } },
    { $inc: { friendshipRevision: 1 } },
    { session: transaction, timestamps: false },
  )
  return result.matchedCount === members.length
}

async function friendCapacity(userId, peerId, transaction) {
  const counts = []
  for (const [member, error] of [[userId, 'friendLimitReached'], [peerId, 'otherFriendLimitReached']]) {
    const count = await Friendship.countDocuments({ members: member, accepted: true, removedAt: null })
      .limit(FRIEND_LIMIT).session(transaction)
    if (count >= FRIEND_LIMIT) return { error }
    counts.push([member, count])
  }
  return { counts }
}

export async function findAcceptedFriend(viewerId, player) {
  const userId = parseFriendId(player)
  if (!userId || userId.equals(viewerId)) return null
  if (!await Friendship.exists(acceptedPair(viewerId, userId))) return null
  const account = await User.findById(userId, publicFields).lean()
  return account?.displayName ? { userId, identity: publicIdentity(account) } : null
}

export async function removeFriendships(userId, transaction, returnPeers = false) {
  const rows = returnPeers
    ? await Friendship.find({ members: userId }, { members: 1 }).session(transaction).lean()
    : []
  await Friendship.deleteMany({ members: userId }, { session: transaction })
  await removeDirectMessages(userId, transaction)
  await removeFriendRoomRequests(userId, transaction)
  return rows.flatMap(({ members }) => members).filter((id) => !id.equals(userId))
}

export async function listFriends(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const viewer = String(session.userId)
  const rows = await Friendship.find({ members: session.userId, removedAt: null }).sort({ createdAt: -1, _id: -1 }).lean({ flattenMaps: true })
  const peerIds = rows.map(({ members }) => members.find((id) => !id.equals(session.userId)))
  const accounts = await User.find({ _id: { $in: [session.userId, ...peerIds] } }, { ...publicFields, appearOffline: 1 }).lean()
  const identities = new Map(accounts.filter((account) => account.displayName).map((account) => [account._id.toString(), publicIdentity(account)]))
  const byId = new Map(accounts.map((account) => [account._id.toString(), account]))
  const friends = []
  const incoming = []
  const outgoing = []
  const acceptedIds = []
  rows.forEach((row, index) => {
    const peer = identities.get(peerIds[index]?.toString())
    if (!peer) return
    if (row.accepted) {
      friends.push({
        ...peer, ...friendPresence(byId.get(peer.userId), req.app.locals.friendsRealtime),
        unread: row.unread?.[viewer] ?? 0,
        ...(row.lastMessageAt && { lastMessageAt: row.lastMessageAt.getTime() }),
      })
      acceptedIds.push(row._id)
    } else if (row.requesterId.equals(session.userId)) outgoing.push(peer.userId)
    else incoming.push({
      id: String(row.requestId ?? row._id), sender: peer, sentAt: (row.requestedAt ?? row.createdAt).getTime(), seen: !!row.seenAt,
    })
  })
  const roomNotices = await listFriendRoomRequests(session.userId, identities, acceptedIds)
  return res.json({ friends, incoming, outgoing, ...roomNotices, appearOffline: !!byId.get(viewer)?.appearOffline })
}

export async function updateFriendVisibility(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const { appearOffline } = req.body ?? {}
  if (typeof appearOffline !== 'boolean') return sendAuthError(res, 400, 'invalidFriendVisibility')
  const result = await User.updateOne({ _id: session.userId, appearOffline: { $ne: appearOffline } }, {
    $set: { appearOffline },
  }, { timestamps: false })
  if (result.modifiedCount) {
    notifySocial(req, [session.userId])
    try {
      await req.app.locals.friendsRealtime?.notifyFriends(session.userId)
    } catch (error) {
      logAuthEvent(res, 'warn', 'friends.presence_failed', { errorType: error.name })
    }
  }
  return res.status(204).end()
}

export async function markFriendRequestsSeen(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const { friendRequests = [], roomRequests = [] } = req.body ?? {}
  if (!Array.isArray(friendRequests) || !Array.isArray(roomRequests) || friendRequests.length + roomRequests.length > 100) {
    return sendAuthError(res, 400, 'invalidFriendRequest')
  }
  const pairs = friendRequests.map(parseFriendId)
  const rooms = roomRequests.map(parseFriendId)
  if ([...pairs, ...rooms].includes(null)) return sendAuthError(res, 400, 'invalidFriendRequest')
  const userId = session.userId
  const updates = []
  if (pairs.length) updates.push(Friendship.updateMany({
    $or: requestIds(pairs), members: userId, requesterId: { $ne: userId }, accepted: false, removedAt: null, seenAt: null,
  }, { $currentDate: { seenAt: true } }, { timestamps: false }))
  if (rooms.length) updates.push(FriendRoomRequest.updateMany({
    _id: { $in: rooms }, seenAt: null,
    $or: [{ targetId: userId, state: 'pending' }, { joinerId: userId, state: 'approved' }],
  }, { $currentDate: { seenAt: true } }, { timestamps: false }))
  if ((await Promise.all(updates)).some(({ modifiedCount }) => modifiedCount)) notifySocial(req, [userId])
  return res.status(204).end()
}

export async function sendFriendRequest(req, res) {
  const active = await findActiveSession(req)
  if (!active) return sendAuthError(res, 401, 'sessionUnavailable')
  const { displayName, userId } = req.body ?? {}
  let requestedId
  if (typeof displayName === 'string' && userId === undefined && isValidDisplayName(displayName.trim())) {
    const matches = await User.find({ displayName: displayName.trim() }, { _id: 1 })
      .collation(displayNameCollation).limit(2).lean()
    if (matches.length > 1) return sendAuthError(res, 409, 'friendNameAmbiguous')
    requestedId = matches[0]?._id
  } else if (displayName === undefined) {
    requestedId = findRoomPeer(active.userId, userId)?.userId
  }
  if (!requestedId) return sendAuthError(res, 404, 'playerNotFound')
  if (requestedId.equals(active.userId)) return sendAuthError(res, 400, 'cannotAddSelf')

  const pairKey = friendshipPair(active.userId, requestedId)
  const result = await mongoose.connection.transaction(async (transaction) => {
    const session = await findActiveSession(req, transaction)
    if (session?.userId.toString() !== active.userId.toString()) return null
    const members = [session.userId, requestedId]
    if (!await lockFriendAccounts(members, transaction)) return 'missing'
    const existing = await Friendship.findOne({ pairKey }).session(transaction).lean()
    if (existing?.accepted) return 'accepted'
    if (existing && !existing.removedAt) return 'pending'
    const { error } = await friendCapacity(session.userId, requestedId, transaction)
    if (error) return { error }
    if (existing) {
      const requestId = new mongoose.Types.ObjectId()
      await Friendship.updateOne({ _id: existing._id }, {
        $set: { requestId, requesterId: session.userId, requestedAt: new Date() },
        $unset: { removedAt: 1, seenAt: 1 },
      }, { session: transaction })
      return { id: String(requestId), status: 'sent' }
    }
    const [request] = await Friendship.create([{ pairKey, members, requesterId: session.userId }], { session: transaction })
    return { id: String(request._id), status: 'sent' }
  })
  if (!result) return sendAuthError(res, 401, 'sessionUnavailable')
  if (result === 'missing') return sendAuthError(res, 404, 'playerNotFound')
  if (result.error) return sendAuthError(res, 409, result.error)
  if (result.status === 'sent') {
    notifySocial(req, [requestedId], { kind: 'request', id: result.id })
    notifySocial(req, [active.userId])
  }
  return res.json({ status: result.status ?? result })
}

export async function respondToFriendRequest(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const id = parseFriendId(req.params.requestId)
  if (!id || typeof req.body?.accepted !== 'boolean') return sendAuthError(res, 400, 'invalidFriendRequest')
  const recipient = { $or: requestIds([id]), members: session.userId, requesterId: { $ne: session.userId }, removedAt: null }
  if (req.body.accepted) {
    const result = await mongoose.connection.transaction(async (transaction) => {
      const active = await findActiveSession(req, transaction)
      if (active?.userId.toString() !== session.userId.toString()) return { status: 401, error: 'sessionUnavailable' }
      const pair = await Friendship.findOne(recipient).session(transaction).lean()
      if (!pair) return { status: 404, error: 'friendRequestNotFound' }
      if (pair.accepted) return {}
      if (!await lockFriendAccounts(pair.members, transaction)) return { status: 404, error: 'friendRequestNotFound' }
      const { error, counts } = await friendCapacity(active.userId, pair.requesterId, transaction)
      if (error) return { status: 409, error }
      await Friendship.updateOne({ _id: pair._id }, { $set: { accepted: true } }, { session: transaction })
      const unlocks = []
      for (const [userId, count] of counts) {
        const ids = await awardFriendAvatar(userId, { session: transaction, count: count + 1 })
        if (ids.length > 0) unlocks.push({ userId, ids })
      }
      return { members: pair.members, unlocks }
    })
    if (result.error) return sendAuthError(res, result.status, result.error)
    if (result.members) notifySocial(req, result.members)
    for (const { userId, ids } of result.unlocks ?? []) publishAvatarUnlocks(userId, ids)
  } else {
    const pair = await Friendship.findOneAndUpdate({ ...recipient, accepted: false }, {
      $currentDate: { removedAt: true },
    }).lean()
    if (pair) notifySocial(req, pair.members)
  }
  return res.status(204).end()
}

export async function removeFriend(req, res) {
  const friendId = parseFriendId(req.params.friendId)
  if (!friendId) return sendAuthError(res, 404, 'playerNotFound')
  const removed = await mongoose.connection.transaction(async (transaction) => {
    const session = await findActiveSession(req, transaction)
    if (!session) return null
    const pair = await Friendship.findOneAndUpdate(acceptedPair(session.userId, friendId), {
      $set: { accepted: false },
      $currentDate: { removedAt: true },
    }, { session: transaction }).lean()
    if (pair) await FriendRoomRequest.deleteMany({ friendshipId: pair._id }, { session: transaction })
    return { members: pair?.members }
  })
  if (!removed) return sendAuthError(res, 401, 'sessionUnavailable')
  if (removed.members) notifySocial(req, removed.members)
  return res.status(204).end()
}
