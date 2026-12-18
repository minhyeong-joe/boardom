import { VALE_GAME_ID } from './socket/game-id.js'
import { CardData } from './socket/effects/cardData.js'

const cards = Object.values(CardData)
export const valeFamilies = [...new Set(cards.map(({ family }) => family))]
export const VALE_AVATAR_SCORE = 70

export const valeAllSummonedFamilies = {
  $or: [
    { 'details.summonedFamilies': { $all: valeFamilies } },
    // Older results only kept the cards still in the player's area at the end.
    { 'details.summonedFamilies': { $exists: false }, $and: valeFamilies.map((family) => ({
      'details.summonedCardIds': { $in: cards.filter((card) => card.family === family).map(({ id }) => id) },
    })) },
  ],
}

export function completedValeMatch(game) {
  const compare = (a, b) => b.score - a.score || b.area.length - a.area.length
  const sorted = [...game.players].sort(compare)
  let rank = 0
  const players = sorted.map((player, index) => {
    if (index === 0 || compare(sorted[index - 1], player) !== 0) rank = index + 1
    return { ...valePlayerResult(player), rank }
  })

  return valeMatch(game, players)
}

export function interruptedValeMatch(game, departingUserId) {
  return valeMatch(game, game.players.map((player) => ({
    ...valePlayerResult(player),
    status: player.userId === departingUserId ? 'forfeited' : 'abandoned',
  })))
}

function valeMatch(game, players) {
  return { _id: game.matchId, gameId: VALE_GAME_ID, completedAt: new Date(), resultVersion: 1, players }
}

function valePlayerResult(player) {
  return {
    userId: player.userId,
    displayName: player.username,
    avatarId: player.avatarId,
    details: {
      score: player.score,
      color: player.color,
      summonedCardIds: [...player.area],
      summonedFamilies: player.summonedFamilies,
    },
  }
}

export function persistValeMatch(saveMatch, match) {
  if (!saveMatch) return
  return Promise.resolve().then(() => saveMatch(match)).catch((error) => {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(), event: 'match.historySaveFailed',
      matchId: match._id, gameId: match.gameId, errorType: error.name,
    }))
  })
}

export const valeHistoryStats = {
  averageScore: { $avg: '$players.details.score' },
  maxScore: { $max: '$players.details.score' },
}
