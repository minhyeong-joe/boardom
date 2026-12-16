export function publicStandings(players, historyUserId) {
  const historyPlayerId = historyUserId?.toString()
  return players.map((player) => ({
    displayName: player.displayName, avatarId: player.avatarId, details: player.details,
    ...publicMatchOutcome(player),
    ...(historyPlayerId && player.userId?.toString() === historyPlayerId && { isHistoryPlayer: true }),
  }))
}

export function publicMatchOutcome({ rank, status }) {
  return status ? { status } : { rank }
}
