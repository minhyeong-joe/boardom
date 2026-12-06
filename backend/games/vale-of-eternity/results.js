import { VALE_GAME_ID } from './socket/game-id.js'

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
    details: { score: player.score, color: player.color, summonedCardIds: [...player.area] },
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
  averageRank: { $avg: { $cond: [{ $eq: ['$players.status', 'forfeited'] }, 4, '$players.rank'] } },
  averageScore: { $avg: '$players.details.score' },
}
