import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { readdirSync } from 'node:fs'
import test from 'node:test'
import { SPLENDOR_GEMS, SPLENDOR_NOBLES, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { getBoard, roomBoard, startBoard } from './board.js'
import { developmentCards, nobles } from './catalog.js'

test('Splendor catalog matches the development assets and in-app rule examples', () => {
  const colors = { diamond: 'white', sapphire: 'blue', emerald: 'green', ruby: 'red', onyx: 'black' }
  const art = readdirSync(new URL('../../../ui/src/assets/splendor/development_cards/', import.meta.url))
    .filter((name) => /^(black|blue|green|red|white)-L[123]-\d{2}\.png$/.test(name))
  const cards = SPLENDOR_TIERS.flatMap(developmentCards)
  assert.equal(cards.length, 90)
  assert.equal(new Set(cards.map(({ id }) => id)).size, 90)
  assert.deepEqual(cards.map(({ tier, bonus, number }) =>
    `${colors[bonus]}-L${tier}-${String(number).padStart(2, '0')}.png`,
  ).sort(), art.sort())
  assert.deepEqual(cards.find(({ id }) => id === 'L2-ruby-1'), {
    id: 'L2-ruby-1', tier: 2, bonus: 'ruby', number: 1, prestigePoints: 2, cost: { onyx: 5 },
  })
  assert.deepEqual(nobles.map(({ id }) => id), SPLENDOR_NOBLES)
  assert.deepEqual(nobles.find(({ id }) => id === 'catherine'), {
    id: 'catherine', prestigePoints: 3, requirements: { emerald: 3, sapphire: 3, ruby: 3 },
  })
})

test('Splendor deals the correct public setup for each supported player count', () => {
  for (const [playerCount, tokensPerGem] of [[2, 4], [3, 5], [4, 7]]) {
    const room = {
      firstPlayerMode: 'rotating',
      players: Array.from({ length: playerCount }, (_, index) => ({
        userId: String(index), username: `Player ${index + 1}`,
      })),
    }
    startBoard(room)
    const board = roomBoard(room)
    assert.equal(board.firstPlayerId, room.players[0].userId)
    assert.equal(board.nobles.length, playerCount + 1)
    assert.equal(new Set(board.nobles).size, playerCount + 1)
    assert.deepEqual(board.remaining, { 1: 36, 2: 26, 3: 16 })
    for (const gem of SPLENDOR_GEMS) {
      assert.equal(board.supply[gem], gem === 'gold' ? 5 : tokensPerGem)
    }
    for (const tier of SPLENDOR_TIERS) {
      assert.equal(board.market[tier].length, 4)
      assert.equal(new Set(board.market[tier].map(({ bonus, number }) => `${bonus}-${number}`)).size, 4)
      for (const card of board.market[tier]) {
        assert.deepEqual(Object.keys(card).sort(), ['bonus', 'number', 'tier'])
      }
    }
    assert.equal('decks' in board, false)
  }
})

test('Splendor advances the starting seat through independently shuffled tables', (t) => {
  const roster = ['A', 'B', 'C', 'D']
  const room = {
    players: roster.map((userId, index) => ({ userId, username: userId, lastSplendorRank: index + 1 })),
    seatOrder: 'random', firstPlayerMode: 'rotating',
  }
  const pickSeat = t.mock.method(crypto, 'randomInt')

  function checkSeats(picks, expectedSeats, expectedTurns) {
    pickSeat.mock.mockImplementation(() => picks.shift())
    startBoard(room)
    const game = getBoard(room)
    assert.deepEqual(game.seatUserIds, expectedSeats)
    assert.deepEqual(game.players.map(({ userId }) => userId), expectedTurns)
    assert.equal(game.firstPlayerId, expectedTurns[0])
    assert.deepEqual(room.players.map(({ userId }) => userId), roster)
  }

  checkSeats([0, 2, 0], ['B', 'D', 'C', 'A'], ['B', 'D', 'C', 'A'])
  checkSeats([1, 2, 0], ['D', 'A', 'C', 'B'], ['A', 'C', 'B', 'D'])
  room.firstPlayerMode = 'loser-first'
  checkSeats([0, 2, 0], ['B', 'D', 'C', 'A'], ['D', 'C', 'A', 'B'])

  room.firstPlayerMode = 'randomized'
  room.seatOrder = 'in-order'
  checkSeats([2], roster, ['C', 'D', 'A', 'B'])
  room.seatOrder = 'random'
  checkSeats([2, 0, 2, 0], ['B', 'D', 'C', 'A'], ['C', 'A', 'B', 'D'])
  room.firstPlayerMode = 'rotating'
  checkSeats([0, 2, 0], ['B', 'D', 'C', 'A'], ['C', 'A', 'B', 'D'])
})
