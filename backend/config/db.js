import mongoose from 'mongoose'
import AuthSession from '../models/AuthSession.js'
import CompletedMatch from '../models/CompletedMatch.js'
import Friendship from '../models/Friendship.js'
import DirectMessage from '../models/DirectMessage.js'
import FriendRoomRequest from '../models/FriendRoomRequest.js'
import User, { ensureUserIndexes } from '../models/User.js'

const cluster = 'mongodb+srv://main.hjuuh70.mongodb.net/'

export async function initializeUserDatabase() {
  const user = process.env.MONGO_DB_USER
  const pass = process.env.MONGO_DB_PASSWORD
  const dbName = process.env.MONGO_DB_NAME || 'Boardom'

  if (!user || !pass) {
    throw new Error('MONGO_DB_USER and MONGO_DB_PASSWORD are required.')
  }

  let hasUsersCollection
  try {
    await mongoose.connect(cluster, {
      user,
      pass,
      authSource: 'admin',
      dbName,
      serverSelectionTimeoutMS: 10000,
    })
    hasUsersCollection = await mongoose.connection.db.listCollections(
      { name: User.collection.name, type: 'collection' },
      { nameOnly: true, authorizedCollections: true },
    ).hasNext()
    if (hasUsersCollection) {
      await ensureUserIndexes()
      await AuthSession.createIndexes()
      await CompletedMatch.createIndexes()
      await Friendship.createIndexes()
      await DirectMessage.createIndexes()
      await FriendRoomRequest.createIndexes()
    }
  } catch (error) {
    await mongoose.disconnect()
    throw new Error(`Could not initialize the MongoDB user database (${error.name}).`)
  }

  if (!hasUsersCollection) {
    await mongoose.disconnect()
    throw new Error(`Users collection was not found in the configured database (${dbName}).`)
  }
}
