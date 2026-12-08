export const SPLENDOR_GAME_ID = 'splendor'

export function getPrestige({ purchasedCards, claimedNobles }) {
  return [...purchasedCards, ...claimedNobles].reduce((total, tile) => total + tile.prestigePoints, 0)
}

/**
 * Project the public tableau after the final round into a versioned result.
 * @param {import('../../../shared/splendor-match').SplendorFinalState} state
 */
export function completedSplendorMatch(state, completedAt = new Date()) {
  const standings = state.players.map(({ userId, displayName, avatarId, purchasedCards, claimedNobles }) => {
    const cards = purchasedCards.map(({ bonus, tier, prestigePoints }) => ({ bonus, tier, prestigePoints }))
    const nobles = claimedNobles.map(({ requirements, prestigePoints }) => ({ requirements: { ...requirements }, prestigePoints }))
    const prestigePoints = getPrestige({ purchasedCards, claimedNobles })
    return { userId, displayName, avatarId, details: { prestigePoints, purchasedCards: cards, claimedNobles: nobles } }
  })
  const compare = (a, b) => b.details.prestigePoints - a.details.prestigePoints ||
    a.details.purchasedCards.length - b.details.purchasedCards.length
  standings.sort(compare)

  let rank = 0
  const players = standings.map((standing, index) => {
    if (index === 0 || compare(standings[index - 1], standing) !== 0) rank = index + 1
    return { ...standing, rank }
  })
  return { _id: state.matchId, gameId: SPLENDOR_GAME_ID, completedAt, resultVersion: 1, players }
}

export const splendorHistoryStats = {
  averagePrestige: { $avg: '$players.details.prestigePoints' },
}
