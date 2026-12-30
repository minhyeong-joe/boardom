import { COUP_GAME_ID } from '../../shared/coup-room.mjs'

export function persistRankedResult(game, gameId, saveMatch) {
  if (!saveMatch || !game.result?.winnerId || game.seats.some(({ isBot }) => isBot)) return

  const players = game.seats.map(({ userId, displayName, avatarId, placement }) => {
    const identity = { userId, displayName, avatarId }
    if (gameId !== COUP_GAME_ID) return { ...identity, rank: placement.place }

    const { stats, coins, influence } = game.result.players.find(player => player.userId === userId)
    return { ...identity, rank: placement, details: { ...stats, coins, influence } }
  }).sort((a, b) => a.rank - b.rank)
  const match = { _id: game.matchId, gameId, completedAt: new Date(), resultVersion: 1, players }
  return Promise.resolve().then(() => saveMatch(match)).catch((error) => {
    console.error(JSON.stringify({
      event: 'match.historySaveFailed', matchId: game.matchId, gameId, errorType: error?.name,
    }))
  })
}
