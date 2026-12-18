import { achievementAvatar as avatar, starterAvatarIds } from '../../shared/avatars.mjs'
import { VALE_AVATAR_SCORE, valeAllSummonedFamilies } from '../games/vale-of-eternity/results.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { SPLENDOR_GAME_ID } from '../games/splendor/results.js'
import CompletedMatch from '../models/CompletedMatch.js'
import Friendship from '../models/Friendship.js'
import User from '../models/User.js'
import { publishAvatarUnlocks } from './avatar-unlock-events.js'
import { designatedAvatarIds, isAvatarVisibleTo, isDesignatedAvatarOwner } from './special-avatars.js'

export function canSelectAvatar(avatarId, unlocks, userId) {
  if (!isAvatarVisibleTo(avatarId, userId)) return false
  return starterAvatarIds.includes(avatarId) || isDesignatedAvatarOwner(avatarId, userId) ||
    (unlocks?.includes(avatarId) ?? false)
}

async function addUnlocks(userId, ids, options) {
  if (ids.length === 0) return []
  const previous = await User.findOneAndUpdate(
    { _id: userId }, { $addToSet: { avatarUnlocks: { $each: ids } } },
    { ...options, timestamps: false, projection: { avatarUnlocks: 1 }, returnDocument: 'before' },
  ).lean()
  return previous ? ids.filter((id) => !previous.avatarUnlocks?.includes(id)) : []
}

export async function recordAvatarUnlocks(userId, ids) {
  const earned = await addUnlocks(userId, ids, { maxTimeMS: 4_000 })
  publishAvatarUnlocks(userId, earned)
}

export function recordRoomCreation(userId) {
  return recordAvatarUnlocks(userId, [avatar.createRoom])
}

export async function awardFriendAvatar(userId, { session, count } = {}) {
  const options = { session, maxTimeMS: 4_000 }
  const friendCount = count ?? await Friendship.countDocuments({ members: userId, accepted: true, removedAt: null })
    .limit(10).setOptions(options)
  return friendCount >= 10 ? addUnlocks(userId, [avatar.have10Friends], options) : []
}

export async function awardMatchAvatars(userId, { session, unlocks, match } = {}) {
  const options = { session, maxTimeMS: 4_000 }
  const owned = unlocks ?? (await User.findById(userId, { avatarUnlocks: 1 }).setOptions(options).lean())?.avatarUnlocks ?? []
  const earned = []
  const completed = (player = {}) => ({ players: { $elemMatch: { userId, rank: { $gte: 1 }, ...player } } })
  const vale = (player) => ({ gameId: VALE_GAME_ID, ...completed(player) })
  const count = (filter, limit) => CompletedMatch.countDocuments(filter).limit(limit).setOptions(options)

  if (!owned.includes(avatar.play100) || !owned.includes(avatar.play10)) {
    const matches = await count(completed(), owned.includes(avatar.play100) ? 10 : 100)
    if (matches >= 10 && !owned.includes(avatar.play10)) earned.push(avatar.play10)
    if (matches >= 100 && !owned.includes(avatar.play100)) earned.push(avatar.play100)
  }
  if (!match || match.gameId === VALE_GAME_ID) {
    if (!owned.includes(avatar.valePlay10) && await count(vale(), 10) >= 10) earned.push(avatar.valePlay10)
    if (!owned.includes(avatar.valeWin5) && await count(vale({ rank: 1 }), 5) >= 5) earned.push(avatar.valeWin5)
    if (!match) {
      // Refresh can recover milestones from recorded matches, including interrupted ones.
      const hasValeMilestone = (details) => CompletedMatch.exists({
        gameId: VALE_GAME_ID, players: { $elemMatch: { userId, ...details } },
      }).setOptions(options)
      if (!owned.includes(avatar.valeScore70) && await hasValeMilestone({ 'details.score': { $gte: VALE_AVATAR_SCORE } })) {
        earned.push(avatar.valeScore70)
      }
      if (!owned.includes(avatar.valeSummonAllFamilies) && await hasValeMilestone(valeAllSummonedFamilies)) {
        earned.push(avatar.valeSummonAllFamilies)
      }
    }
  }
  const rank = match?.players.find((player) => String(player.userId) === String(userId))?.rank
  if (rank >= 1 && !owned.includes(avatar.defeatedChikorita) && isAvatarVisibleTo(avatar.defeatedChikorita, userId) &&
      match.players.some((player) => player.rank > rank && isDesignatedAvatarOwner(avatar.chikorita, player.userId))) {
    earned.push(avatar.defeatedChikorita)
  }
  if (rank === 1) {
    if (match.gameId === SPLENDOR_GAME_ID && match.tracksSplendorWins && !owned.includes(avatar.splendor5Wins) &&
        await count({ gameId: SPLENDOR_GAME_ID, tracksSplendorWins: true, ...completed({ rank: 1 }) }, 5) >= 5) {
      earned.push(avatar.splendor5Wins)
    }
    if (match.players.length === 2) {
      const opponent = match.players.find((player) => player.rank > 1)
      const eligible = [avatar.miduck]
      if (match.gameId === SPLENDOR_GAME_ID && match.pace === 'fast') eligible.push(avatar.sleeplendor)
      if (match.gameId === VALE_GAME_ID) eligible.push(avatar.lux)
      earned.push(...designatedAvatarIds(opponent?.userId).filter((id) => eligible.includes(id) && !owned.includes(id)))
    }
  }
  return addUnlocks(userId, earned, options)
}
