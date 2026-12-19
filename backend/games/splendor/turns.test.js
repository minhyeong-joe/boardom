import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { avatarUnlockEvents } from '../../auth/avatar-unlock-events.js'
import User from '../../models/User.js'
import { recordSplendorMilestones } from './avatar-unlocks.js'
import { getBoard, roomBoard, startBoard } from './board.js'
import { developmentCards, nobles } from './catalog.js'
import { getPrestige } from './results.js'
import { applyTurnAction, applyTurnTimeout, getActivePlayer, getBonuses, getEligibleNobles } from './turns.js'
import { expireSplendorClock, splendorClockView, stopSplendorClock, syncSplendorClock } from './timing.js'

function setup(lastStartingSeat, maxScore) {
  const room = {
    firstPlayerMode: 'rotating',
    lastStartingSeat,
    maxScore,
    players: ['one', 'two', 'three'].map((userId) => ({ userId, username: userId })),
  }
  startBoard(room)
  const game = getBoard(room)
  return { room, game, player: getActivePlayer(game) }
}

function card(tier, bonus, number) {
  return developmentCards(tier).find((entry) => entry.bonus === bonus && entry.number === number)
}

function noble(nobleId) {
  return nobles.find(({ id }) => id === nobleId)
}

function zeroPointCards(bonus, count) {
  return developmentCards(1).filter((card) => card.bonus === bonus && card.prestigePoints === 0).slice(0, count)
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

test('Thanos is awarded on purchasing the fifth development card bonus color in one match', async (t) => {
  const { game, player } = setup()
  game.nobles = []
  const save = t.mock.method(User, 'findOneAndUpdate', () => ({ lean: async () => ({ avatarUnlocks: [] }) }))
  Object.assign(player.tokens, { diamond: 1, sapphire: 1, emerald: 2, ruby: 1, onyx: 1, gold: 1 })
  player.purchasedCards = ['diamond', 'sapphire', 'emerald', 'ruby'].map((bonus) => card(1, bonus, 1))
  player.purchasedCards.push(card(1, 'diamond', 2))
  const missingColor = card(1, 'onyx', 1)
  player.reservedCards = [missingColor]

  recordSplendorMilestones(game)
  assert.equal(save.mock.callCount(), 0)

  player.tokens.gold = 0
  const notice = once(avatarUnlockEvents, 'unlocked', { signal: AbortSignal.timeout(2000) })
  apply(game, { type: 'purchase-card', source: 'reserved', cardId: missingColor.id })
  recordSplendorMilestones(game)
  recordSplendorMilestones(game)
  assert.deepEqual(await notice, [player.userId, { ids: [avatar.splendorThanos], matchId: undefined }])
  assert.equal(save.mock.callCount(), 1)
})

test('the second noble awards immediately and 20 prestige qualifies only in a 15-prestige game', async (t) => {
  const save = t.mock.method(User, 'findOneAndUpdate', () => ({ lean: async () => ({ avatarUnlocks: [] }) }))
  const { game, player } = setup(undefined, 20)
  const secondNoble = noble('machiavelli')
  game.nobles = [secondNoble]
  player.claimedNobles = [noble('isabella')]
  player.purchasedCards = ['diamond', 'sapphire'].flatMap((bonus) => zeroPointCards(bonus, 4))
  player.purchasedCards.push(...['onyx', 'emerald', 'sapphire', 'diamond'].map((bonus) => card(3, bonus, 1)))
  recordSplendorMilestones(game)
  assert.equal(save.mock.callCount(), 0)

  const nobleNotice = once(avatarUnlockEvents, 'unlocked', { signal: AbortSignal.timeout(2000) })
  apply(game, { type: 'reserve-card', source: 'deck', tier: 1 })
  assert.ok(getPrestige(player) >= 20)
  recordSplendorMilestones(game)
  assert.deepEqual(await nobleNotice, [player.userId, { ids: [avatar.splendor2Nobles], matchId: undefined }])

  const fifteen = setup(undefined, 15)
  fifteen.game.nobles = [secondNoble]
  fifteen.player.purchasedCards = [
    ...['diamond', 'sapphire'].flatMap((bonus) => zeroPointCards(bonus, 4)),
    ...['onyx', 'emerald', 'diamond'].map((bonus) => card(3, bonus, 1)),
    card(1, 'diamond', 2),
  ]
  const purchase = { ...card(3, 'sapphire', 1), cost: {} }
  fifteen.player.reservedCards = [purchase]
  const prestigeNotice = once(avatarUnlockEvents, 'unlocked', { signal: AbortSignal.timeout(2000) })
  apply(fifteen.game, { type: 'purchase-card', source: 'reserved', cardId: purchase.id })
  assert.equal(getPrestige(fifteen.player), 20)
  recordSplendorMilestones(fifteen.game)
  assert.deepEqual(await prestigeNotice, [fifteen.player.userId, { ids: [avatar.splendor20Points], matchId: undefined }])
  assert.equal(save.mock.callCount(), 2)
})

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
  const topCard = game.decks[1][0]
  apply(game, reserve)
  assert.equal(game.phase, 'return-tokens')
  assert.equal(game.turnNumber, 1)
  assert.equal(getActivePlayer(game), player)
  assert.equal(player.reservedCards.length, 0)
  assert.equal(game.decks[1][0], topCard)
  assert.equal(game.history.length, 0)
  reject(game, reserve, 'RETURN_TOKENS_REQUIRED')
  const giveBack = (tokens) => ({ type: 'return-tokens', tokens })
  reject(game, giveBack({ gold: 1 }), 'NOT_YOUR_TURN', 'two')
  reject(game, giveBack({ ruby: 1 }), 'INVALID_RETURN')
  reject(game, giveBack({ gold: 2 }), 'INVALID_RETURN')
  reject(game, giveBack({}), 'INVALID_RETURN')
  apply(game, giveBack({ gold: 1 }))
  assert.deepEqual(player.reservedCards, [topCard])
  assert.deepEqual(game.history.map(({ revision, type }) => [revision, type]), [[1, 'reserve-card'], [2, 'return-tokens']])
  assert.equal(player.tokens.gold, 2)
  assert.equal(game.supply.gold, 5)
  assert.equal(game.phase, 'action')
  assert.equal(game.turnNumber, 2)
  reject(game, giveBack({ gold: 1 }), 'INVALID_ACTION')
})

test('Splendor can undo the entire overflowing token pickup without spending the turn', () => {
  const { game, player } = setup()
  Object.assign(player.tokens, { sapphire: 4, diamond: 4, gold: 1 })
  const before = structuredClone(game)
  const take = { type: 'take-tokens', tokens: { emerald: 1, ruby: 1, onyx: 1 } }
  const cancel = { type: 'cancel-overflow' }
  apply(game, take)
  assert.equal(game.phase, 'return-tokens')
  reject(game, cancel, 'NOT_YOUR_TURN', 'two')
  apply(game, cancel)
  assert.deepEqual(game, { ...before, revision: 2 })
  reject(game, cancel, 'INVALID_ACTION')
  apply(game, { type: 'take-tokens', tokens: { ruby: 2 } })
  apply(game, { type: 'return-tokens', tokens: { ruby: 1 } })
  assert.equal(game.turnNumber, 2)
  assert.deepEqual(game.history.map(({ revision }) => revision), [3, 4])
})

test('Splendor timeout rolls back an uncommitted blind reservation and consumes the turn', () => {
  const { game, player } = setup()
  Object.assign(player.tokens, { sapphire: 4, diamond: 4, gold: 2 })
  const before = structuredClone(game)
  apply(game, { type: 'reserve-card', source: 'deck', tier: 1 })
  applyTurnTimeout(game)
  assert.deepEqual(game.players, before.players)
  assert.deepEqual(game.decks, before.decks)
  assert.deepEqual(game.supply, before.supply)
  assert.equal(game.turnNumber, 2)
  assert.deepEqual(game.history.map(({ type }) => type), ['timeout'])
})

test('Splendor keeps the turn clock through overflow and replaces it with a full noble clock', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100_000 })
  const { game, player } = setup()
  const isabella = noble('isabella')
  game.nobles = [isabella, noble('machiavelli')]
  player.purchasedCards = ['diamond', 'sapphire', 'onyx'].flatMap((bonus) => zeroPointCards(bonus, 4))
  Object.assign(player.tokens, { ruby: 5, sapphire: 5 })
  const events = []
  function sync(pace) {
    syncSplendorClock(game, pace, {
      onTimeout: () => events.push('cue'),
      onExpire: () => { applyTurnTimeout(game); sync(pace) },
    })
  }
  t.after(() => stopSplendorClock(game))
  sync('chill')
  assert.equal(splendorClockView(game), undefined)
  sync('fast')
  assert.equal(splendorClockView(game).durationMs, 30_000)
  stopSplendorClock(game)
  sync('slow')
  const slowTurnMs = 60_000
  assert.equal(splendorClockView(game).durationMs, slowTurnMs)

  t.mock.timers.tick(slowTurnMs - 1)
  apply(game, { type: 'take-tokens', tokens: { emerald: 2 } })
  sync('slow')
  assert.equal(splendorClockView(game).remainingMs, 1)
  apply(game, { type: 'return-tokens', tokens: { ruby: 2 } })
  sync('slow')
  assert.equal(splendorClockView(game).kind, 'noble')
  const nobleChoiceMs = 10_000
  assert.equal(splendorClockView(game).remainingMs, nobleChoiceMs)

  t.mock.timers.tick(nobleChoiceMs - 1)
  assert.deepEqual(events, [])
  t.mock.timers.tick(1)
  assert.deepEqual(events, ['cue'])
  assert.equal(expireSplendorClock(game), true)
  assert.deepEqual(player.claimedNobles, [])
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)
  assert.deepEqual(player.claimedNobles, [isabella])
  assert.equal(game.history.at(-1).type, 'timeout')
  assert.equal(game.history.at(-1).claimedNobleId, isabella.id)
  assert.equal(game.turnNumber, 2)
  assert.equal(splendorClockView(game).remainingMs, slowTurnMs)
})

test('Splendor counts a timeout on the last turn of the final round as complete', () => {
  const { game } = setup()
  game.turnNumber = game.players.length
  game.finalRound = 1
  applyTurnTimeout(game)
  assert.equal(game.phase, 'finished')
  assert.ok(game.result)
  assert.equal(game.history.at(-1).type, 'timeout')
})

test('Splendor can cancel an overflowing reservation before the deck or market changes', () => {
  const { game, player } = setup()
  Object.assign(player.tokens, { sapphire: 4, diamond: 4, gold: 2 })
  const before = structuredClone(game)
  const reserveActions = [
    { type: 'reserve-card', source: 'deck', tier: 1 },
    { type: 'reserve-card', source: 'market', cardId: game.market[1][0].id },
  ]
  for (const [index, reserve] of reserveActions.entries()) {
    apply(game, reserve)
    assert.equal(game.phase, 'return-tokens')
    assert.deepEqual(game.market, before.market)
    assert.deepEqual(game.decks, before.decks)
    assert.deepEqual(player.reservedCards, [])
    assert.deepEqual(game.history, [])
    apply(game, { type: 'cancel-overflow' })
    assert.deepEqual(game, { ...before, revision: (index + 1) * 2 })
  }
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

test('Splendor awards one eligible noble automatically using purchased bonuses', () => {
  const { room, game, player } = setup()
  const mary = noble('mary')
  game.nobles = [mary]
  const missingBonus = card(1, 'ruby', 4)
  player.purchasedCards = [card(1, 'ruby', 1), card(1, 'ruby', 3), card(1, 'ruby', 5), ...zeroPointCards('emerald', 4)]
  player.reservedCards = [missingBonus]
  Object.assign(player.tokens, { ruby: 4, emerald: 4 })
  Object.assign(game.supply, { ruby: 1, emerald: 1 })
  apply(game, { type: 'take-tokens', tokens: { diamond: 2 } })
  assert.deepEqual(player.claimedNobles, [])
  assert.deepEqual(roomBoard(room).nobles, ['mary'])

  const take = { type: 'take-tokens', tokens: { diamond: 1, sapphire: 1, onyx: 1 } }
  apply(game, take)
  apply(game, take)
  apply(game, { type: 'purchase-card', source: 'reserved', cardId: missingBonus.id })
  assert.equal(game.turnNumber, 5)
  assert.equal(game.phase, 'action')
  assert.deepEqual(player.claimedNobles, [mary])
  assert.deepEqual(roomBoard(room).nobles, [])
  assert.equal(getPrestige(player), 3)
})

test('Splendor waits for overflow before a mandatory choice and awards only one noble per turn', () => {
  const { game, player } = setup()
  const isabella = noble('isabella')
  const machiavelli = noble('machiavelli')
  game.nobles = [isabella, machiavelli, noble('mary')]
  player.purchasedCards = ['diamond', 'sapphire', 'onyx'].flatMap((bonus) => zeroPointCards(bonus, 4))
  Object.assign(player.tokens, { ruby: 5, sapphire: 5 })
  Object.assign(game.supply, { ruby: 0, sapphire: 0 })

  apply(game, { type: 'take-tokens', tokens: { emerald: 2 } })
  const choose = { type: 'choose-noble', nobleId: 'isabella' }
  reject(game, choose, 'RETURN_TOKENS_REQUIRED')
  apply(game, { type: 'return-tokens', tokens: { ruby: 2 } })
  assert.equal(game.phase, 'choose-noble')
  assert.equal(game.turnNumber, 1)
  assert.deepEqual(getEligibleNobles(game, player), [isabella, machiavelli])
  reject(game, { type: 'choose-noble', nobleId: 'mary' }, 'NOBLE_UNAVAILABLE')
  reject(game, choose, 'NOT_YOUR_TURN', 'two')
  reject(game, { type: 'pass' }, 'NOBLE_CHOICE_REQUIRED')
  apply(game, choose)
  assert.equal(game.turnNumber, 2)
  assert.deepEqual(player.claimedNobles, [isabella])
  assert.deepEqual(game.nobles.map(({ id }) => id), ['machiavelli', 'mary'])

  const take = { type: 'take-tokens', tokens: { diamond: 1, ruby: 1, onyx: 1 } }
  apply(game, take)
  apply(game, take)
  apply(game, { type: 'reserve-card', source: 'deck', tier: 1 })
  apply(game, { type: 'return-tokens', tokens: { gold: 1 } })
  assert.deepEqual(player.claimedNobles, [isabella, machiavelli])
  assert.deepEqual(game.nobles.map(({ id }) => id), ['mary'])
})

test('Splendor completes the current round once and a later seat can overtake the player who triggered it', () => {
  const { game } = setup(0)
  game.nobles = []
  game.turnNumber = 5
  const trigger = getActivePlayer(game)
  assert.equal(trigger.userId, 'three')
  trigger.purchasedCards = [card(3, 'onyx', 1), card(3, 'ruby', 1), card(3, 'emerald', 1), card(2, 'sapphire', 1)]
  const triggerCard = card(1, 'diamond', 2)
  trigger.reservedCards.push(triggerCard)
  trigger.tokens.emerald = 3
  apply(game, { type: 'purchase-card', source: 'reserved', cardId: triggerCard.id })
  assert.equal(getPrestige(trigger), 15)
  assert.equal(game.finalRound, 2)
  assert.equal(game.turnNumber, 6)
  assert.equal(game.phase, 'action')
  assert.equal(game.result, undefined)

  const lastPlayer = getActivePlayer(game)
  assert.equal(lastPlayer.userId, 'one')
  lastPlayer.purchasedCards = [card(3, 'onyx', 2), card(3, 'ruby', 2), card(3, 'diamond', 1), card(2, 'sapphire', 3)]
  const finalCard = card(2, 'diamond', 1)
  lastPlayer.reservedCards.push(finalCard, card(3, 'sapphire', 4))
  lastPlayer.tokens.ruby = 4
  apply(game, { type: 'purchase-card', source: 'reserved', cardId: finalCard.id })
  assert.equal(game.phase, 'finished')
  assert.equal(game.turnNumber, 6)
  assert.equal(getActivePlayer(game), null)
  const result = game.result
  assert.equal(result._id, game.matchId)
  assert.deepEqual(result.players.map(({ userId, rank, details }) =>
    [userId, rank, details.prestigePoints, details.purchasedCards.length],
  ), [['one', 1, 16, 5], ['three', 2, 15, 5], ['two', 3, 0, 0]])
  assert.equal(result.players[0].displayName, 'one')
  reject(game, { type: 'pass' }, 'MATCH_FINISHED', 'two')
  assert.equal(game.result, result)
})

for (const maxScore of [20, 25]) {
  test(`Splendor triggers the final round at the ${maxScore}-prestige house-rule target`, () => {
    const { game, player } = setup(undefined, maxScore)
    game.nobles = []
    const fivePointCards = developmentCards(3).filter(({ prestigePoints }) => prestigePoints === 5)
    player.purchasedCards = [
      ...fivePointCards.slice(0, (maxScore - 5) / 5),
      card(3, 'onyx', 1),
    ]
    assert.equal(getPrestige(player), maxScore - 1)
    apply(game, { type: 'take-tokens', tokens: { diamond: 2 } })
    assert.equal(game.finalRound, null)
    apply(game, { type: 'take-tokens', tokens: { ruby: 2 } })
    apply(game, { type: 'take-tokens', tokens: { onyx: 2 } })

    const finalCard = card(1, 'diamond', 2)
    player.reservedCards.push(finalCard)
    player.tokens.emerald = 3
    apply(game, { type: 'purchase-card', source: 'reserved', cardId: finalCard.id })
    assert.equal(getPrestige(player), maxScore)
    assert.equal(game.finalRound, 2)
    assert.equal(game.phase, 'action')
    apply(game, { type: 'take-tokens', tokens: { sapphire: 2 } })
    apply(game, { type: 'take-tokens', tokens: { emerald: 2 } })
    assert.equal(game.phase, 'finished')
    assert.equal(game.result.maxScore, maxScore)
    assert.equal(game.result.players[0].details.prestigePoints, maxScore)
  })
}

test('Splendor can reach the threshold through a noble choice on the last seat without starting another round', () => {
  const { game } = setup()
  game.turnNumber = 3
  const player = getActivePlayer(game)
  const isabella = noble('isabella')
  game.nobles = [isabella, noble('machiavelli')]
  player.purchasedCards = [
    card(3, 'diamond', 1), card(3, 'sapphire', 1), card(3, 'onyx', 1),
    ...['diamond', 'sapphire', 'onyx'].flatMap((bonus) => zeroPointCards(bonus, 3)),
  ]
  assert.equal(getPrestige(player), 12)
  apply(game, { type: 'take-tokens', tokens: { ruby: 2 } })
  assert.equal(game.phase, 'choose-noble')
  assert.equal(game.finalRound, null)
  assert.equal(game.result, undefined)

  apply(game, { type: 'choose-noble', nobleId: 'isabella' })
  assert.equal(game.finalRound, 1)
  assert.equal(game.turnNumber, 3)
  assert.equal(game.phase, 'finished')
  const [winner] = game.result.players
  assert.equal(winner.userId, 'three')
  assert.equal(winner.rank, 1)
  assert.equal(winner.details.prestigePoints, 15)
  assert.deepEqual(winner.details.claimedNobles, [isabella])
})
