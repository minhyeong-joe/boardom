import mongoose from 'mongoose'
import { isValidDisplayName, isValidEmail, isValidUsername } from '../auth/validation.js'

export const usernameCollation = { locale: 'en', strength: 2 }

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    validate: {
      validator(username) {
        return this.provider !== 'Boardom' || isValidUsername(username)
      },
      message: 'Username must be 4 to 16 characters and use only letters and digits.',
    },
  },
  displayName: {
    type: String,
    default: null,
    validate: {
      validator: (displayName) => displayName === null || isValidDisplayName(displayName),
      message: 'Display name must be 2 to 24 characters and start with a letter or digit. Spaces, hyphens, underscores, and apostrophes are allowed. Spaces cannot be consecutive or at the end.',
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
  name: 'boardom_username_unique_case_insensitive',
  unique: true,
  partialFilterExpression: { provider: 'Boardom', username: { $type: 'string' } },
  collation: usernameCollation,
})

const User = mongoose.model('User', userSchema)

export async function ensureUserIndexes() {
  // Build the Boardom-only index before removing the older global indexes.
  await User.createIndexes()
  const indexes = await User.collection.indexes()
  const legacy = indexes.filter(({ name, key, unique, sparse }) => (
    (name === 'username_1' || name === 'username_unique_case_insensitive')
    && key.username === 1 && Object.keys(key).length === 1 && unique && !sparse
  ))
  for (const { name } of legacy) {
    try {
      await User.collection.dropIndex(name)
    } catch (error) {
      if (error.code !== 27) throw error
    }
  }
}

export default User
