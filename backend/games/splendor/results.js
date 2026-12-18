import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { developmentCards, nobles } from './catalog.js'

export const SPLENDOR_GAME_ID = 'splendor'

export function getPrestige({ purchasedCards, claimedNobles }) {
  return [...purchasedCards, ...claimedNobles].reduce((total, tile) => total + tile.prestigePoints, 0)
}

function playerResult({ userId, displayName, avatarId, purchasedCards, claimedNobles }) {
  const cards = purchasedCards.map(({ id, bonus, tier, number, prestigePoints, cost }) => (
    { id, bonus, tier, number, prestigePoints, cost: { ...cost } }
  ))
  const visited = claimedNobles.map(({ id, requirements, prestigePoints }) => ({ id, requirements: { ...requirements }, prestigePoints }))
  const prestigePoints = getPrestige({ purchasedCards, claimedNobles })
  return { userId, displayName, avatarId, details: { prestigePoints, purchasedCards: cards, claimedNobles: visited } }
}

/**
 * Project the public tableau after the final round into a versioned result.
 * @param {import('../../../shared/splendor-match').SplendorFinalState} state
 */
export function completedSplendorMatch(state, completedAt = new Date()) {
  const standings = state.players.map(playerResult)
  const compare = (a, b) => b.details.prestigePoints - a.details.prestigePoints ||
    a.details.purchasedCards.length - b.details.purchasedCards.length
  standings.sort(compare)

  let rank = 0
  const players = standings.map((standing, index) => {
    if (index === 0 || compare(standings[index - 1], standing) !== 0) rank = index + 1
    return { ...standing, rank }
  })
  // The five-win avatar starts counting with results written by this version.
  return { ...splendorMatch(state, completedAt, players), tracksSplendorWins: true }
}

export function interruptedSplendorMatch(state, departingUserId, completedAt = new Date()) {
  const players = state.players.map((player) => ({
    ...playerResult(player),
    status: player.userId === departingUserId ? 'forfeited' : 'abandoned',
  }))
  return splendorMatch(state, completedAt, players)
}

function splendorMatch(state, completedAt, players) {
  return {
    _id: state.matchId, gameId: SPLENDOR_GAME_ID, completedAt, resultVersion: 2,
    maxScore: state.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE, pace: state.pace, players,
  }
}

const legacyCardKey = ({ tier, bonus, prestigePoints }) => `${tier}:${bonus}:${prestigePoints}`
const legacyCards = new Map()
for (const card of SPLENDOR_TIERS.flatMap(developmentCards)) {
  const key = legacyCardKey(card)
  legacyCards.set(key, legacyCards.has(key) ? null : card)
}

const nobleKey = ({ prestigePoints, requirements }) => JSON.stringify([prestigePoints, Object.entries(requirements).sort()])
const legacyNobles = new Map(nobles.map((noble) => [nobleKey(noble), noble]))

export function restoreLegacySplendorArtwork(players) {
  return players.map((player) => ({
    ...player,
    details: {
      ...player.details,
      // Multiple development cards can have the same recorded tier, bonus and prestige.
      purchasedCards: player.details.purchasedCards.map((card) => legacyCards.get(legacyCardKey(card)) ?? card),
      claimedNobles: player.details.claimedNobles.map((noble) => legacyNobles.get(nobleKey(noble)) ?? noble),
    },
  }))
}

export function persistSplendorMatch(saveMatch, match) {
  if (!saveMatch) return
  return Promise.resolve().then(() => saveMatch(match)).catch((error) => {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(), event: 'match.historySaveFailed',
      matchId: match._id, gameId: match.gameId, errorType: error?.name,
    }))
  })
}

export const splendorHistoryStats = {
  averagePrestige: { $avg: '$players.details.prestigePoints' },
  maxPrestige: { $max: '$players.details.prestigePoints' },
}
