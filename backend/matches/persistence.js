import mongoose from 'mongoose'
import CompletedMatch from '../models/CompletedMatch.js'
import User from '../models/User.js'
import { awardMatchAvatars } from '../auth/avatar-unlocks.js'
import { publishAvatarUnlocks } from '../auth/avatar-unlock-events.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'

export async function saveCompletedMatch(match) {
  const unlocks = await mongoose.connection.transaction(async (session) => {
    const options = { session, maxTimeMS: 4_000 }
    if (await CompletedMatch.exists({ _id: match._id }).setOptions(options)) return []

    const players = []
    const earned = []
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
      for (const { userId, rank } of players) {
        if (!userId || !rank) continue
        const ids = await awardMatchAvatars(userId, { session, includeVale: match.gameId === VALE_GAME_ID, matchPlayers: players })
        if (ids.length > 0) earned.push({ userId, ids })
      }
    }
    return earned
  }, { maxCommitTimeMS: 4_000 })
  for (const { userId, ids } of unlocks) publishAvatarUnlocks(userId, ids, match._id)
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

