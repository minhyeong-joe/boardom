export const CODENAMES_GAME_ID = 'codenames'
export const CODENAMES_PLAYER_COUNTS = [4, 5, 6, 7, 8]
export const CODENAMES_FIRST_TURNS = ['red-first', 'blue-first', 'randomized']
export const CODENAMES_TEAMS = ['red', 'blue']
export const CODENAMES_WAITING_EVENT = 'codenames:waiting'
export const CODENAMES_STARTED_EVENT = 'codenames:started'

export function codenamesTeamCapacity(maxPlayers) {
  return Math.ceil(maxPlayers / 2)
}

export function codenamesStartIssue(players, maxPlayers, hostUserId) {
  const counts = CODENAMES_TEAMS.map((team) => players.filter((player) => player.team === team).length)
  if (players.some((player) => !player.team)) return 'TEAMS_UNASSIGNED'
  if (players.length > maxPlayers || counts.some((count) => count < 2 || count > codenamesTeamCapacity(maxPlayers))) {
    return 'TEAMS_INVALID'
  }
  if (players.some((player) => !player.isConnected || (player.userId !== hostUserId && !player.isReady))) {
    return 'PLAYERS_NOT_READY'
  }
  return null
}
