import mongoose from 'mongoose'

const authSessionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: 'AuthSessions', autoIndex: false, autoCreate: false })

export default mongoose.model('AuthSession', authSessionSchema)
