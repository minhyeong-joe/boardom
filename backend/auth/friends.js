import mongoose from 'mongoose'
import Friendship, { friendshipPair } from '../models/Friendship.js'
import User, { displayNameCollation } from '../models/User.js'
import { findRoomPeer } from '../realtime/room-profile.js'
import { roomMemberIdentity } from '../realtime/room-member.js'
import { sendAuthError } from './logging.js'
import { findActiveSession } from './sessions.js'
import { isValidDisplayName } from './validation.js'

const publicFields = { displayName: 1, avatarId: 1 }

function parseId(value) {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value)
    ? new mongoose.Types.ObjectId(value) : null
}

function publicIdentity(account) {
  return roomMemberIdentity({ ...account, userId: account._id.toString() })
}

export async function findAcceptedFriend(viewerId, player) {
  const userId = parseId(player)
  if (!userId || userId.equals(viewerId)) return null
  const pairKey = friendshipPair(viewerId, userId)
  if (!await Friendship.exists({ pairKey, accepted: true })) return null
  const account = await User.findById(userId, publicFields).lean()
  return account?.displayName ? { userId, identity: publicIdentity(account) } : null
}

export function removeFriendships(userId, transaction) {
  return Friendship.deleteMany({ members: userId }, { session: transaction })
}

export async function listFriends(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const rows = await Friendship.find({ members: session.userId }).sort({ createdAt: -1, _id: -1 }).lean()
  const peerIds = rows.map(({ members }) => members.find((id) => !id.equals(session.userId)))
  const accounts = await User.find({ _id: { $in: peerIds } }, publicFields).lean()
  const identities = new Map(accounts.filter((account) => account.displayName).map((account) => [account._id.toString(), publicIdentity(account)]))
  const friends = []
  const incoming = []
  const outgoing = []
  rows.forEach((row, index) => {
    const peer = identities.get(peerIds[index]?.toString())
    if (!peer) return
    if (row.accepted) friends.push(peer)
    else if (row.requesterId.equals(session.userId)) outgoing.push(peer.userId)
    else incoming.push({ id: row._id.toString(), sender: peer, sentAt: row.createdAt.getTime() })
  })
  return res.json({ friends, incoming, outgoing })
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
    // Lock both accounts against deletion before creating their relationship.
    const members = [session.userId, requestedId]
    const accounts = await User.updateMany(
      { _id: { $in: members }, displayName: { $type: 'string' } },
      { $inc: { friendshipRevision: 1 } },
      { session: transaction, timestamps: false },
    )
    if (accounts.matchedCount !== members.length) return 'missing'
    const existing = await Friendship.findOne({ pairKey }).session(transaction).lean()
    if (existing?.accepted) return 'accepted'
    if (existing) return 'pending'
    await Friendship.create([{ pairKey, members, requesterId: session.userId }], { session: transaction })
    return 'sent'
  })
  if (!result) return sendAuthError(res, 401, 'sessionUnavailable')
  if (result === 'missing') return sendAuthError(res, 404, 'playerNotFound')
  return res.json({ status: result })
}

export async function respondToFriendRequest(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const id = parseId(req.params.requestId)
  if (!id || typeof req.body?.accepted !== 'boolean') return sendAuthError(res, 400, 'invalidFriendRequest')
  const recipient = { _id: id, members: session.userId, requesterId: { $ne: session.userId } }
  if (req.body.accepted) {
    const result = await Friendship.updateOne({ ...recipient, accepted: false }, { $set: { accepted: true } })
    if (!result.matchedCount && !await Friendship.exists({ ...recipient, accepted: true })) {
      return sendAuthError(res, 404, 'friendRequestNotFound')
    }
  } else {
    await Friendship.deleteOne({ ...recipient, accepted: false })
  }
  return res.status(204).end()
}
