import mongoose from 'mongoose'
import { isValidEmail, isValidUsername } from '../auth/validation.js'

export const usernameCollation = { locale: 'en', strength: 2 }

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required() {
      return this.provider === 'Boardom'
    },
    trim: true,
    validate: {
      validator: (username) => username == null || isValidUsername(username),
      message: 'Username must be 4 to 16 characters and use only letters, digits, hyphens, or underscores.',
    },
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    validate: { validator: isValidEmail, message: 'Invalid email address.' },
    unique: true,
  },
  provider: {
    type: String,
    enum: ['Boardom', 'Google'],
    required: true,
    default: 'Boardom',
  },
  googleSubject: {
    type: String,
    select: false,
    required() {
      return this.provider === 'Google'
    },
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

userSchema.index({ googleSubject: 1 }, {
  unique: true,
  partialFilterExpression: { googleSubject: { $type: 'string' } },
})

userSchema.index({ username: 1 }, {
  name: 'username_unique_case_insensitive',
  unique: true,
  partialFilterExpression: { username: { $type: 'string' } },
  collation: usernameCollation,
})

const User = mongoose.model('User', userSchema)

export async function ensureUserIndexes() {
  // Keep uniqueness enforced while replacing the index that allowed only one missing username.
  await User.createIndexes()
  const indexes = await User.collection.indexes()
  const legacy = indexes.find(({ name, key, unique, sparse, partialFilterExpression }) => (
    name === 'username_1' && key.username === 1 && Object.keys(key).length === 1
    && unique && !sparse && !partialFilterExpression
  ))
  if (!legacy) return

  try {
    await User.collection.dropIndex(legacy.name)
  } catch (error) {
    if (error.code !== 27) throw error
  }
}

export default User
