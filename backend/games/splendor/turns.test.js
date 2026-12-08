import assert from 'node:assert/strict'
import test from 'node:test'
import { getBoard, roomBoard, startBoard } from './board.js'
import { developmentCards } from './catalog.js'
import { applyTurnAction, getActivePlayer, getBonuses } from './turns.js'

function setup(lastStartingSeat) {
  const room = {
    firstPlayerMode: 'rotating',
    lastStartingSeat,
    players: ['one', 'two', 'three'].map((userId) => ({ userId, username: userId })),
  }
  startBoard(room)
  const game = getBoard(room)
  return { room, game, player: getActivePlayer(game) }
}

function card(tier, bonus, number) {
  return developmentCards(tier).find((entry) => entry.bonus === bonus && entry.number === number)
}

function apply(game, action) {
  const { userId } = getActivePlayer(game)
  assert.deepEqual(applyTurnAction(game, userId, action), { ok: true })
}

function reject(game, action, code, userId = getActivePlayer(game).userId) {
  const before = structuredClone(game)
  assert.deepEqual(applyTurnAction(game, userId, action), { ok: false, code })
  assert.deepEqual(game, before)
}

test('Splendor takes one action per turn in seat order starting from the selected player', () => {
  const { game } = setup(0)
  const take = { type: 'take-tokens', tokens: { diamond: 1, ruby: 1, onyx: 1 } }
  assert.deepEqual(game.players.map(({ userId }) => userId), ['two', 'three', 'one'])
  assert.equal(getActivePlayer(game).userId, 'two')
  reject(game, take, 'NOT_YOUR_TURN', 'one')
  reject(game, take, 'NOT_PLAYER', 'spectator')
  reject(game, null, 'INVALID_ACTION')
  for (const userId of ['two', 'three', 'one']) {
    assert.equal(getActivePlayer(game).userId, userId)
    apply(game, take)
  }
  assert.equal(game.turnNumber, 4)
  assert.equal(getActivePlayer(game).userId, 'two')
  assert.equal(game.supply.diamond, 2)
})

test('Splendor checks token colors, distinct availability, and the four-token stack threshold', () => {
  const { game } = setup()
  const take = (tokens) => ({ type: 'take-tokens', tokens })
  for (const tokens of [{}, { ruby: 1 }, { diamond: 1, ruby: 1 }, { ruby: 2, diamond: 1 },
    { gold: 2 }, { cyan: 2 }, { ruby: -2 }, { ruby: 1.5 }, { ruby: '2' }]) {
    reject(game, take(tokens), 'INVALID_TAKE')
  }
  game.supply.ruby = 4
  apply(game, take({ ruby: 2 }))
  assert.equal(game.supply.ruby, 2)
  reject(game, take({ ruby: 2 }), 'INVALID_TAKE')
  Object.assign(game.supply, { sapphire: 0, emerald: 0, onyx: 0 })
  reject(game, take({ diamond: 1 }), 'INVALID_TAKE')
  apply(game, take({ ruby: 1, diamond: 1 }))
  game.supply.diamond = 0
  reject(game, take({ diamond: 1 }), 'INVALID_TAKE')
  apply(game, take({ ruby: 1 }))
  assert.equal(game.supply.ruby, 0)
})

test('Splendor reserves face-up cards and blind deck tops, refills market slots, and caps reservations', () => {
  const { room, game, player } = setup()
  const faceUp = game.market[2][1]
  const replacement = game.decks[2][0]
  const blind = game.decks[3][0]
  reject(game, { type: 'reserve-card', source: 'market', cardId: blind.id }, 'CARD_UNAVAILABLE')
  apply(game, { type: 'reserve-card', source: 'market', cardId: faceUp.id })
  assert.deepEqual(player.reservedCards, [faceUp])
  assert.equal(game.market[2][1], replacement)
  assert.equal(player.tokens.gold, 1)
  assert.equal(game.supply.gold, 4)

  const secondPlayer = getActivePlayer(game)
  const tierThreeMarket = [...game.market[3]]
  game.supply.gold = 0
  apply(game, { type: 'reserve-card', source: 'deck', tier: 3 })
  assert.deepEqual(secondPlayer.reservedCards, [blind])
  assert.equal(secondPlayer.tokens.gold, 0)
  assert.deepEqual(game.market[3], tierThreeMarket)
  assert.equal(roomBoard(room).remaining[3], 15)
  assert.equal(roomBoard(room).market[3].some(({ bonus, number }) =>
    bonus === blind.bonus && number === blind.number,
  ), false)
  assert.equal('players' in roomBoard(room), false)

  const thirdPlayer = getActivePlayer(game)
  thirdPlayer.reservedCards = game.decks[1].splice(0, 3)
  reject(game, { type: 'reserve-card', source: 'deck', tier: 1 }, 'RESERVATION_LIMIT')
  reject(game, { type: 'purchase-card', source: 'reserved', cardId: faceUp.id }, 'CARD_UNAVAILABLE')
  apply(game, { type: 'take-tokens', tokens: { emerald: 1, diamond: 1, onyx: 1 } })

  game.decks[2] = []
  apply(game, { type: 'reserve-card', source: 'market', cardId: replacement.id })
  assert.equal(game.market[2][1], null)
  assert.equal(roomBoard(room).market[2].length, 3)
  reject(game, { type: 'reserve-card', source: 'deck', tier: 2 }, 'CARD_UNAVAILABLE')
})

test('Splendor applies permanent discounts and accepts optional wild gold with exact payment', () => {
  const { game, player } = setup()
  const target = card(1, 'onyx', 6)
  game.market[1] = [target, null, null, null]
  game.decks[1] = []
  player.purchasedCards.push(card(1, 'diamond', 1))
  Object.assign(player.tokens, { diamond: 1, sapphire: 2, ruby: 1, gold: 2 })
  const purchase = { type: 'purchase-card', source: 'market', cardId: target.id }
  reject(game, { ...purchase, payment: { sapphire: 2, ruby: 1 } }, 'INVALID_PAYMENT')
  reject(game, { ...purchase, payment: { diamond: 1, sapphire: 2, ruby: 1, gold: 1 } }, 'INVALID_PAYMENT')
  reject(game, { ...purchase, payment: { diamond: 2, ruby: 1, gold: 1 } }, 'INVALID_PAYMENT')

  const goldBefore = game.supply.gold
  apply(game, { ...purchase, payment: { diamond: 1, sapphire: 1, gold: 2 } })
  assert.equal(player.tokens.sapphire, 1)
  assert.equal(player.tokens.ruby, 1)
  assert.equal(player.tokens.gold, 0)
  assert.equal(game.supply.gold, goldBefore + 2)
  assert.equal(getBonuses(player).onyx, 1)
  assert.equal(game.market[1][0], null)
})

test('Splendor buys a reserved card using minimum gold or for free with enough bonuses', () => {
  const { game, player } = setup()
  const target = card(1, 'ruby', 3)
  const retained = card(1, 'ruby', 1)
  player.reservedCards = [target, retained]
  const purchase = { type: 'purchase-card', source: 'reserved', cardId: target.id }
  reject(game, purchase, 'INVALID_PAYMENT')
  Object.assign(player.tokens, { sapphire: 1, emerald: 1, gold: 3 })
  apply(game, purchase)
  assert.equal(player.tokens.gold, 2)
  assert.deepEqual(player.reservedCards, [retained])
  assert.deepEqual(player.purchasedCards, [target])

  const secondPlayer = getActivePlayer(game)
  const free = card(1, 'diamond', 1)
  secondPlayer.purchasedCards = [1, 2, 3, 4].map((number) => card(1, 'sapphire', number))
  secondPlayer.reservedCards = [free]
  const supplyBefore = { ...game.supply }
  apply(game, { type: 'purchase-card', source: 'reserved', cardId: free.id })
  assert.deepEqual(game.supply, supplyBefore)
  assert.equal(secondPlayer.reservedCards.length, 0)
})

test('Splendor holds the turn during overflow and permits returning just-taken tokens or gold', () => {
  const { game, player } = setup()
  Object.assign(player.tokens, { sapphire: 4, diamond: 4, gold: 2 })
  const reserve = { type: 'reserve-card', source: 'deck', tier: 1 }
  apply(game, reserve)
  assert.equal(game.phase, 'return-tokens')
  assert.equal(game.turnNumber, 1)
  assert.equal(getActivePlayer(game), player)
  reject(game, reserve, 'RETURN_TOKENS_REQUIRED')
  const giveBack = (tokens) => ({ type: 'return-tokens', tokens })
  reject(game, giveBack({ gold: 1 }), 'NOT_YOUR_TURN', 'two')
  reject(game, giveBack({ ruby: 1 }), 'INVALID_RETURN')
  reject(game, giveBack({ gold: 2 }), 'INVALID_RETURN')
  reject(game, giveBack({}), 'INVALID_RETURN')
  apply(game, giveBack({ gold: 1 }))
  assert.equal(player.tokens.gold, 2)
  assert.equal(game.supply.gold, 5)
  assert.equal(game.phase, 'action')
  assert.equal(game.turnNumber, 2)
  reject(game, giveBack({ gold: 1 }), 'INVALID_ACTION')
})

test('Splendor permits passing only when the player has no legal action', () => {
  const { game, player } = setup()
  const pass = { type: 'pass' }
  reject(game, pass, 'LEGAL_ACTION_AVAILABLE')
  Object.assign(game.supply, { sapphire: 0, diamond: 0, emerald: 0, ruby: 0, onyx: 0 })
  reject(game, pass, 'LEGAL_ACTION_AVAILABLE')
  player.reservedCards = game.decks[1].splice(0, 3)
  const affordable = card(1, 'onyx', 1)
  game.market[1][0] = affordable
  player.tokens.emerald = 3
  reject(game, pass, 'LEGAL_ACTION_AVAILABLE')
  player.tokens.emerald = 0
  apply(game, pass)
  assert.equal(game.turnNumber, 2)
})
