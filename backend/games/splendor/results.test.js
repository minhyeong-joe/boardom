import assert from 'node:assert/strict'
import test from 'node:test'
import { completedSplendorMatch } from './results.js'

test('Splendor final state projects public prestige and resolves ties by purchased developments', () => {
  const card = (bonus, tier, prestigePoints) => ({
    id: `L${tier}-${bonus}-1`, number: 1, bonus, tier, prestigePoints, cost: { diamond: 3 },
  })
  const developments = [card('diamond', 3, 5), card('ruby', 3, 4), card('onyx', 2, 3), card('emerald', 2, 3)]
  const lower = [card('diamond', 3, 4), card('ruby', 3, 3), card('onyx', 2, 3)]
  const tied = [...developments, card('emerald', 1, 0)]
  const noble = { id: 'machiavelli', requirements: { diamond: 4, sapphire: 4 }, prestigePoints: 3 }
  const makePlayer = (userId, purchasedCards, claimedNobles = []) => ({
    userId, displayName: userId, purchasedCards, claimedNobles, reservedCards: [card('ruby', 3, 5)],
  })
  const game = {
    matchId: 'test-match',
    pace: 'fast',
    players: [
      makePlayer('more-cards', tied),
      makePlayer('shared-first', developments),
      makePlayer('fourth', [
        ...lower, ...Array(3).fill(card('diamond', 1, 0)), ...Array(4).fill(card('sapphire', 1, 0)),
      ], [noble]),
      makePlayer('also-first', developments),
    ],
  }
  const completedAt = new Date(0)
  const match = completedSplendorMatch(game, completedAt)
  assert.equal(match.completedAt, completedAt)
  assert.equal(match.resultVersion, 2)
  assert.equal(match.tracksSplendorWins, true)
  assert.equal(match.pace, 'fast')
  assert.deepEqual(
    match.players.map(({ userId, rank, details }) => [userId, rank, details.prestigePoints, details.purchasedCards.length]),
    [['shared-first', 1, 15, 4], ['also-first', 1, 15, 4], ['more-cards', 3, 15, 5], ['fourth', 4, 13, 10]],
  )
  assert.deepEqual(Object.keys(match.players[0].details), ['prestigePoints', 'purchasedCards', 'claimedNobles'])
  developments[0].prestigePoints = 0
  developments[0].cost.diamond = 0
  noble.requirements.diamond = 0
  assert.equal(match.players[0].details.purchasedCards[0].prestigePoints, 5)
  assert.equal(match.players[0].details.purchasedCards[0].cost.diamond, 3)
  assert.equal(match.players[3].details.claimedNobles[0].requirements.diamond, 4)
})
