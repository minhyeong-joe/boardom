import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    unique: true,
  },
  provider: {
    type: String,
    enum: ['Boardom', 'Google'],
    required: true,
    default: 'Boardom',
  },
  passwordHash: {
    type: String,
    select: false,
    default: null,
    required() {
      return this.provider === 'Boardom'
    },
    validate: {
      validator(hash) {
        return this.provider !== 'Google' || hash === null
      },
      message: 'Google accounts cannot have a password hash.',
    },
  },
  lastSignIn: {
    type: Date,
    default: null,
  },
}, {
  collection: 'Users',
  timestamps: true,
  autoCreate: false,
  autoIndex: false,
})

export default mongoose.model('User', userSchema)
