import mongoose from 'mongoose'

const objectId = mongoose.Schema.Types.ObjectId
const schema = new mongoose.Schema({
  key: { type: String, required: true },
  friendshipId: { type: objectId, required: true },
  requesterId: { type: objectId, required: true },
  targetId: { type: objectId, required: true },
  joinerId: { type: objectId, required: true },
  ownerId: { type: objectId, required: true },
  ownerVisitId: { type: String, required: true },
  accessRevision: { type: Number, required: true },
  gameId: { type: String, required: true },
  roomId: { type: String, required: true },
  kind: { type: String, enum: ['invite', 'join'], required: true },
  state: { type: String, enum: ['pending', 'approved'], default: 'pending', required: true },
  seenAt: Date,
  approvedAt: Date,
  expiresAt: { type: Date, required: true },
}, { timestamps: true, autoCreate: false, autoIndex: false })

schema.index({ key: 1, expiresAt: 1 })
schema.index({ friendshipId: 1 })
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
schema.index({ requesterId: 1, state: 1 })
schema.index({ targetId: 1, state: 1 })
schema.index({ joinerId: 1, state: 1 })

export default mongoose.model('FriendRoomRequest', schema)
