import mongoose from 'mongoose'
import DirectMessage from '../models/DirectMessage.js'
import Friendship from '../models/Friendship.js'
import { acceptedPair, notifySocial, parseFriendId } from './friend-access.js'
import { sendAuthError } from './logging.js'
import { findActiveSession } from './sessions.js'

const pageSize = 50
const clientIdPattern = /^[a-zA-Z0-9_-]{1,64}$/

function messageView(message) {
  return {
    id: message._id.toString(),
    sequence: message.sequence,
    senderId: message.senderId.toString(),
    text: message.text,
    sentAt: message.sentAt.getTime(),
  }
}

export function removeDirectMessages(userId, transaction) {
  return DirectMessage.deleteMany({ $or: [{ senderId: userId }, { recipientId: userId }] }, { session: transaction })
}

export async function listDirectMessages(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const friendId = parseFriendId(req.params.friendId)
  if (!friendId) return sendAuthError(res, 404, 'playerNotFound')
  const { before } = req.query
  const sequence = typeof before === 'string' && /^[1-9]\d*$/.test(before) ? Number(before) : null
  if (before !== undefined && !Number.isSafeInteger(sequence)) return sendAuthError(res, 400, 'invalidMessageCursor')
  const pair = await Friendship.findOne(acceptedPair(session.userId, friendId)).select('_id').lean()
  if (!pair) return sendAuthError(res, 404, 'playerNotFound')
  const rows = await DirectMessage.find({
    friendshipId: pair._id,
    ...(sequence && { sequence: { $lt: sequence } }),
  }).sort({ sequence: -1 }).limit(pageSize + 1).lean()
  if (!await Friendship.exists({ _id: pair._id, accepted: true })) return sendAuthError(res, 404, 'playerNotFound')
  const page = rows.slice(0, pageSize)
  return res.json({
    messages: page.reverse().map(messageView),
    ...(rows.length > pageSize && { nextBefore: page[0].sequence }),
  })
}

export async function sendDirectMessage(req, res) {
  const friendId = parseFriendId(req.params.friendId)
  const clientId = req.body?.clientId
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
  if (!friendId) return sendAuthError(res, 404, 'playerNotFound')
  if (!text || text.length > 500 || typeof clientId !== 'string' || !clientIdPattern.test(clientId)) {
    return sendAuthError(res, 400, 'invalidDirectMessage')
  }
  const result = await mongoose.connection.transaction(async (transaction) => {
    const session = await findActiveSession(req, transaction)
    if (!session) return { error: 'sessionUnavailable', status: 401 }
    const senderId = session.userId
    const pair = await Friendship.findOne(acceptedPair(senderId, friendId)).session(transaction).lean()
    if (!pair) return { error: 'playerNotFound', status: 404 }
    const existing = await DirectMessage.findOne({ friendshipId: pair._id, senderId, clientId }).session(transaction).lean()
    if (existing) {
      if (existing.text !== text) return { error: 'messageIdConflict', status: 409 }
      return { message: existing, created: false }
    }
    const next = await Friendship.findOneAndUpdate({ _id: pair._id, accepted: true }, {
      $inc: { messageSequence: 1, [`unread.${friendId}`]: 1 },
      $currentDate: { lastMessageAt: true },
    }, { session: transaction, returnDocument: 'after' }).lean()
    if (!next) return { error: 'playerNotFound', status: 404 }
    const [message] = await DirectMessage.create([{
      friendshipId: pair._id, senderId, recipientId: friendId, clientId, text,
      sequence: next.messageSequence, sentAt: next.lastMessageAt,
    }], { session: transaction })
    return { message, created: true }
  })
  if (result.error) return sendAuthError(res, result.status, result.error)
  const message = messageView(result.message)
  if (result.created) {
    notifySocial(req, [friendId], { kind: 'message', id: message.id, friendId: message.senderId })
    notifySocial(req, [message.senderId], { kind: 'message', id: message.id, friendId: String(friendId), own: true })
  }
  return res.json(message)
}

export async function markDirectMessagesRead(req, res) {
  const friendId = parseFriendId(req.params.friendId)
  const { through } = req.body ?? {}
  if (!friendId) return sendAuthError(res, 404, 'playerNotFound')
  if (!Number.isSafeInteger(through) || through < 1) return sendAuthError(res, 400, 'invalidMessageCursor')
  const result = await mongoose.connection.transaction(async (transaction) => {
    const session = await findActiveSession(req, transaction)
    if (!session) return { error: 'sessionUnavailable', status: 401 }
    const reader = String(session.userId)
    const pair = await Friendship.findOne(acceptedPair(session.userId, friendId)).session(transaction).lean({ flattenMaps: true })
    if (!pair) return { error: 'playerNotFound', status: 404 }
    if (through > (pair.messageSequence ?? 0)) return { error: 'invalidMessageCursor', status: 400 }
    if (through <= (pair.readThrough?.[reader] ?? 0)) return { reader, changed: false }
    const remaining = await DirectMessage.countDocuments({
      friendshipId: pair._id, recipientId: session.userId, sequence: { $gt: through },
    }).session(transaction)
    await Friendship.updateOne({ _id: pair._id }, {
      $max: { [`readThrough.${reader}`]: through },
      $set: { [`unread.${reader}`]: remaining },
    }, { session: transaction, timestamps: false })
    return { reader, changed: true }
  })
  if (result.error) return sendAuthError(res, result.status, result.error)
  if (result.changed) notifySocial(req, [result.reader])
  return res.status(204).end()
}
