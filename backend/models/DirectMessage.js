import mongoose from 'mongoose'

const objectId = mongoose.Schema.Types.ObjectId
const schema = new mongoose.Schema({
  friendshipId: { type: objectId, required: true },
  senderId: { type: objectId, required: true },
  recipientId: { type: objectId, required: true },
  sequence: { type: Number, required: true },
  clientId: { type: String, required: true },
  text: { type: String, required: true, maxlength: 500 },
  sentAt: { type: Date, required: true },
}, { autoCreate: false, autoIndex: false })

schema.index({ friendshipId: 1, sequence: -1 }, { unique: true })
schema.index({ friendshipId: 1, senderId: 1, clientId: 1 }, { unique: true })
schema.index({ friendshipId: 1, recipientId: 1, sequence: 1 })
schema.index({ senderId: 1 })
schema.index({ recipientId: 1 })

export default mongoose.model('DirectMessage', schema)
