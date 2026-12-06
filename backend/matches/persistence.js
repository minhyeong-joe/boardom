import mongoose from 'mongoose'
import CompletedMatch from '../models/CompletedMatch.js'
import User from '../models/User.js'

export async function saveCompletedMatch(match) {
  await mongoose.connection.transaction(async (session) => {
    const options = { session, maxTimeMS: 4_000 }
    if (await CompletedMatch.exists({ _id: match._id }).setOptions(options)) return

    const players = []
    for (const { userId, displayName, avatarId, ...result } of match.players) {
      // Take a write lock so account deletion and saving a player's identity cannot cross.
      const { matchedCount } = await User.updateOne(
        { _id: userId }, { $currentDate: { updatedAt: true } }, { ...options, timestamps: false },
      )
      players.push(matchedCount ? { userId, displayName, avatarId, ...result } : result)
    }
    if (players.some((player) => player.userId)) {
      await CompletedMatch.updateOne(
        { _id: match._id }, { $setOnInsert: { ...match, players } }, { ...options, upsert: true },
      )
    }
  }, { maxCommitTimeMS: 4_000 })
}

export async function removeMatchAccount(userId, session) {
  await CompletedMatch.deleteMany({
    'players.userId': userId,
    players: { $not: { $elemMatch: { userId: { $exists: true, $ne: userId } } } },
  }, { session })
  await CompletedMatch.updateMany(
    { 'players.userId': userId },
    { $unset: { 'players.$[player].userId': '', 'players.$[player].displayName': '', 'players.$[player].avatarId': '' } },
    { session, arrayFilters: [{ 'player.userId': userId }] },
  )
}

