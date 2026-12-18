import mongoose from 'mongoose'
import { SPLENDOR_MAX_SCORES, SPLENDOR_PACES } from '../../shared/splendor-room.mjs'

const playerSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  displayName: String,
  avatarId: String,
  rank: { type: Number, required() { return !this.status }, min: 1 },
  status: { type: String, enum: ['forfeited', 'abandoned'] },
  details: mongoose.Schema.Types.Mixed,
}, { _id: false })

const schema = new mongoose.Schema({
  _id: String,
  gameId: { type: String, required: true },
  completedAt: { type: Date, required: true },
  resultVersion: { type: Number, required: true },
  maxScore: { type: Number, enum: SPLENDOR_MAX_SCORES },
  pace: { type: String, enum: SPLENDOR_PACES },
  tracksSplendorWins: Boolean,
  players: { type: [playerSchema], required: true },
}, { collection: 'CompletedMatches', autoCreate: false, autoIndex: false })

schema.index({ 'players.userId': 1, completedAt: -1, _id: -1 })
schema.index({ 'players.userId': 1, gameId: 1, completedAt: -1, _id: -1 })

export default mongoose.model('CompletedMatch', schema)
