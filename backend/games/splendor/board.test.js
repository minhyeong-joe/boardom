import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import test from 'node:test'
import { SPLENDOR_GEMS, SPLENDOR_NOBLES, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { roomBoard, startBoard } from './board.js'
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
