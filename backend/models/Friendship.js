import mongoose from 'mongoose'

const friendshipSchema = new mongoose.Schema({
  pairKey: { type: String, required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, required: true }],
  requesterId: { type: mongoose.Schema.Types.ObjectId, required: true },
  accepted: { type: Boolean, default: false, required: true },
  removedAt: Date,
  requestedAt: Date,
  requestId: mongoose.Schema.Types.ObjectId,
  seenAt: Date,
  messageSequence: Number,
  lastMessageAt: Date,
  unread: { type: Map, of: Number },
  readThrough: { type: Map, of: Number },
  activityRevision: Number,
}, { timestamps: true, autoCreate: false, autoIndex: false })

friendshipSchema.index({ pairKey: 1 }, { unique: true })
friendshipSchema.index({ members: 1 })
friendshipSchema.index({ requestId: 1 }, { unique: true, sparse: true })

export function friendshipPair(firstId, secondId) {
  return [firstId.toString(), secondId.toString()].sort().join(':')
}

export default mongoose.model('Friendship', friendshipSchema)
