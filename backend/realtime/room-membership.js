import { randomUUID } from 'node:crypto'
import User from '../models/User.js'
import { recordRoomCreation } from '../auth/avatar-unlocks.js'

const leaseMs = 90_000
const renewMs = 25_000

export const outsideRoomFilter = {
  // Use database time so every worker evaluates the same lease.
  $expr: { $lte: [{ $ifNull: ['$roomMembership.expiresAt', new Date(0)] }, '$$NOW'] },
}

function extendMembership(filter, token) {
  return User.findOneAndUpdate(filter, [{
    $set: { roomMembership: { token, expiresAt: { $add: ['$$NOW', leaseMs] } } },
  }], {
    returnDocument: 'after',
    projection: { displayName: 1, avatarId: 1 },
    maxTimeMS: 4_000,
    timestamps: false,
    updatePipeline: true,
  })
}

export async function acquireRoomMembership(userId, onExpire) {
  const token = randomUUID()
  const owner = { _id: userId, 'roomMembership.token': token }
  // Stop serving the membership by the earliest time the database can expire it.
  let deadline = performance.now() + leaseMs
  const user = await extendMembership({
    _id: userId,
    displayName: { $type: 'string' },
    ...outsideRoomFilter,
  }, token)
  if (!user) return null

  let expiryTimer
  let renewalTimer
  let releaseRequest
  function release() {
    clearTimeout(expiryTimer)
    clearTimeout(renewalTimer)
    // A failed release can be recovered by the database lease expiring.
    releaseRequest ??= Promise.resolve().then(() =>
      User.updateOne(owner, { $unset: { roomMembership: 1 } }, { timestamps: false, maxTimeMS: 4_000 }),
    ).catch(() => {})
    return releaseRequest
  }

  function expire() {
    if (releaseRequest) return
    try {
      onExpire()
    } finally {
      void release()
    }
  }

  function isActive() {
    return !releaseRequest && performance.now() < deadline
  }

  function schedule() {
    clearTimeout(expiryTimer)
    expiryTimer = setTimeout(expire, Math.max(0, deadline - performance.now())).unref()
    renewalTimer = setTimeout(renew, renewMs).unref()
  }

  async function renew() {
    if (!isActive()) return expire()
    const nextDeadline = performance.now() + leaseMs
    let renewed
    try {
      renewed = await extendMembership({
        ...owner,
        $expr: { $gt: ['$roomMembership.expiresAt', '$$NOW'] },
      }, token)
    } catch {
      if (isActive()) renewalTimer = setTimeout(renew, renewMs).unref()
      return
    }
    if (!renewed || !isActive()) return expire()
    deadline = nextDeadline
    schedule()
  }

  schedule()
  return { user, release, isActive, expire, recordRoomCreation: () => recordRoomCreation(userId) }
}
