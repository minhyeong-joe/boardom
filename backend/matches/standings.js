export function publicStandings(players) {
  return players.map((player) => ({
    displayName: player.displayName, avatarId: player.avatarId, details: player.details,
    ...publicMatchOutcome(player),
  }))
}

export function publicMatchOutcome({ rank, status }) {
  return status ? { status } : { rank }
}
