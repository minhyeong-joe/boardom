import { CODENAMES_GAME_ID } from '../../../shared/codenames-room.mjs'

export function persistCodenamesResult(game, saveMatch, forfeitedUserId) {
  if (!saveMatch || game.automatedTeam) return
  const players = game.players.map(({ userId, displayName, avatarId, team, role }) => ({
    userId, displayName, avatarId,
    ...(game.winner ? { rank: team === game.winner ? 1 : 2 }
      : { status: userId === forfeitedUserId ? 'forfeited' : 'abandoned' }),
    details: { team, role, winner: game.winner, endReason: game.endReason, remainingAgents: { ...game.remainingAgents } },
  }))
  const result = { _id: game.matchId, gameId: CODENAMES_GAME_ID, completedAt: new Date(), resultVersion: 1, players }
  void Promise.resolve().then(() => saveMatch(result)).catch((error) => {
    console.error(JSON.stringify({
      event: 'match.historySaveFailed', matchId: game.matchId, gameId: CODENAMES_GAME_ID, errorType: error?.name,
    }))
  })
}

function countWins(role) {
  return { $sum: { $cond: [{
    $and: [{ $eq: ['$players.rank', 1] }, { $eq: ['$players.details.role', role] }],
  }, 1, 0] } }
}

export const codenamesHistoryStats = {
  winsAsSpymaster: countWins('spymaster'),
  winsAsOperative: countWins('operative'),
}
