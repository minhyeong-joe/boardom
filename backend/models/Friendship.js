import mongoose from 'mongoose'

const friendshipSchema = new mongoose.Schema({
  pairKey: { type: String, required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, required: true }],
  requesterId: { type: mongoose.Schema.Types.ObjectId, required: true },
  accepted: { type: Boolean, default: false, required: true },
}, { timestamps: true, autoCreate: false, autoIndex: false })

friendshipSchema.index({ pairKey: 1 }, { unique: true })
friendshipSchema.index({ members: 1 })

export function friendshipPair(firstId, secondId) {
  return [firstId.toString(), secondId.toString()].sort().join(':')
}

export default mongoose.model('Friendship', friendshipSchema)
