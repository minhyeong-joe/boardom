import assert from 'node:assert/strict'
import test from 'node:test'
import { COUP_FEEDBACK_MS, COUP_ROLES } from '../../../shared/coup-game.mjs'
import {
  advanceCoupFeedback, applyCoupAction, applyCoupTimeout, coupGameView, createCoupGame, departCoupGame, lockCoupClock, stopCoupGame,
} from './game.js'

function match(count = 3, { firstPlayerId = 'a', pickIndex = (max) => max - 1, feedbackMs = 0 } = {}) {
  return createCoupGame({
    roomId: 'room', matchId: 'match', firstPlayerId, now: 0, pace: 'slow', pickIndex, feedbackMs,
    players: Array.from({ length: count }, (_, index) => {
      const userId = String.fromCharCode(97 + index)
      return { userId, displayName: userId, avatarId: 'avatar_1' }
    }),
  })
}

const seat = (game, userId) => game.seats.find((player) => player.userId === userId)
const view = coupGameView
const send = (game, userId, choice) => applyCoupAction(game, userId, game.decisionId, choice, 0)
const declare = (action, targetId) => ({ type: 'declare', action, targetId })
const pass = { type: 'pass' }
const challenge = { type: 'challenge' }
const concede = { type: 'concede' }
const block = (role) => ({ type: 'block', role })
const prove = (slot) => ({ type: 'prove', slot })
const reveal = (slot) => ({ type: 'reveal', slot })

test('challenge feedback plays before reveal prompts, with full clocks and final-only stats', () => {
  const game = match(2, { feedbackMs: COUP_FEEDBACK_MS })
  seat(game, 'a').hand[1].revealed = true
  let now = 0
  const action = (userId, choice) => applyCoupAction(game, userId, game.decisionId, choice, now)
  function playFeedback(kind) {
    const before = view(game)
    assert.equal(before.phase, 'feedback')
    assert.equal(before.feedback.kind, kind)
    assert.equal(before.timer, null)
    assert.equal(before.result, null)
    assert.equal(advanceCoupFeedback(game, before.decisionId, before.feedback.endsAt - 1), false)
    assert.equal(lockCoupClock(game, before.feedback.endsAt), null)
    now = before.feedback.endsAt
    assert.equal(advanceCoupFeedback(game, before.decisionId, now), true)
    assert.equal(advanceCoupFeedback(game, before.decisionId, now), false)
  }
  assert.equal(action('a', declare('tax')), undefined)
  assert.equal(action('b', challenge), 'FEEDBACK_IN_PROGRESS')
  assert.equal(view(game).seats[0].stats, undefined)
  playFeedback('declaration')
  assert.equal(view(game, 'b').timer.endsAt, now + 12_000)
  assert.equal(action('b', challenge), undefined)
  playFeedback('challenge')
  assert.equal(action('a', concede), undefined)
  const outcome = view(game)
  assert.equal(outcome.history.find(({ id }) => id === outcome.feedback.eventId).type, 'conceded')
  assert.equal(outcome.seats[0].influence[0].kind, 'face-down')
  playFeedback('challenge-result')
  assert.equal(view(game, 'a').timer.endsAt, now + 20_000)
  assert.deepEqual(view(game, 'a').choice, { phase: 'influence-loss', slots: [0], reason: 'challenge' })
  assert.equal(view(game, 'b').choice, null)
  assert.equal(action('a', reveal(0)), undefined)
  assert.equal(view(game).seats[0].influence[0].kind, 'revealed')
  playFeedback('effect')
  const finished = view(game)
  assert.equal(finished.result.winnerId, 'b')
  assert.equal(finished.seats[1].influence[0].kind, 'face-down')
  assert.ok(finished.result.players[1].influence.every(card => card.kind === 'active' && card.role))
  assert.equal(finished.result.players[1].coins, 2)
  assert.deepEqual(finished.result.players[0].stats, {
    challenged: 1, bluffs: 1, successfulBluffs: 0, caughtBluffs: 1, challenges: 0, successfulChallenges: 0,
  })
  assert.equal(finished.result.players[1].stats.successfulChallenges, 1)
})

test('results count unchallenged action and block bluffs and both challenge outcomes', () => {
  const game = match(2)
  swapWithCourt(game, 'a', 0, 'duke')
  moves(game, ['a', declare('foreign-aid')], ['b', block('duke')], ['a', pass])
  moves(game, ['b', declare('income')])
  moves(game, ['a', declare('steal', 'b')], ['b', pass], ['b', pass])
  moves(game, ['b', declare('income')])
  moves(game, ['a', declare('tax')], ['b', challenge], ['a', prove(0)], ['b', reveal(0)])
  moves(game, ['b', declare('tax')], ['a', challenge], ['b', concede], ['b', reveal(1)])
  const [a, b] = view(game).result.players
  assert.equal(a.stats.bluffs, 1)
  assert.equal(a.stats.successfulBluffs, 1)
  assert.equal(b.stats.bluffs, 2)
  assert.equal(b.stats.successfulBluffs, 1)
  assert.equal(a.stats.challenges, 1)
  assert.equal(a.stats.successfulChallenges, 1)
  assert.equal(b.stats.challenges, 1)
  assert.equal(b.stats.successfulChallenges, 0)
})

test('conceding an honest claim wins the challenge without counting a caught bluff', () => {
  const game = match(2)
  swapWithCourt(game, 'a', 0, 'duke')
  moves(game, ['a', declare('tax')], ['b', challenge], ['a', concede], ['a', reveal(0)])
  stopCoupGame(game)
  const [claimant, challenger] = view(game).result.players
  assert.equal(claimant.stats.challenged, 1)
  assert.equal(claimant.stats.bluffs, 0)
  assert.equal(claimant.stats.caughtBluffs, 0)
  assert.equal(challenger.stats.challenges, 1)
  assert.equal(challenger.stats.successfulChallenges, 1)
})

test('the proved card stays face up until the challenger reveals, then the replacement stays private', () => {
  const game = match(3, { feedbackMs: COUP_FEEDBACK_MS })
  swapWithCourt(game, 'a', 0, 'duke')
  const card = seat(game, 'a').hand[0]
  const replacement = game.court.at(-1)
  assert.notEqual(replacement.role, card.role)
  let now = 0
  const action = (userId, choice) => {
    assert.equal(applyCoupAction(game, userId, game.decisionId, choice, now), undefined)
    assertCards(game)
  }
  function proceed() {
    now = game.decision.endsAt
    assert.equal(advanceCoupFeedback(game, game.decisionId, now), true)
    assertCards(game)
  }
  action('a', declare('tax'))
  proceed()
  action('b', challenge)
  proceed()
  action('a', prove(0))
  const proof = view(game).pending.proof
  assert.equal(proof.role, 'duke')
  assert.equal(proof.slot, 0)
  assert.equal(seat(game, 'a').hand[0], card)
  assert.equal(card.revealed, false)
  assert.equal(view(game).seats[0].influence[1].kind, 'face-down')
  proceed()
  assert.equal(view(game, 'b').choice.reason, 'challenge')
  assert.deepEqual(view(game).pending.proof, proof)
  action('b', reveal(0))
  assert.equal(view(game).seats[1].influence[0].kind, 'revealed')
  assert.equal(seat(game, 'a').hand[0], card)
  let firstSwap = true
  game.pickIndex = max => {
    if (!firstSwap) return max - 1
    firstSwap = false
    return max - 2
  }
  proceed()
  const dealing = view(game)
  assert.equal(dealing.phase, 'feedback')
  assert.equal(dealing.pending.proof, undefined)
  assert.equal(dealing.seats[0].influence[0].kind, 'face-down')
  assert.equal(view(game, 'a').seats[0].influence[0].role, replacement.role)
  const replaced = dealing.history.at(-1)
  assert.equal(replaced.type, 'proof-replaced')
  assert.equal(Object.hasOwn(replaced, 'role'), false)
  assert.ok(dealing.history.find(({ type }) => type === 'revealed').id < replaced.id)
  proceed()
  assert.equal(game.seats[0].coins, 5)
})

test('ending during the Exchange draw animation restores both cards and cancels the prompt', () => {
  const game = match(2, { feedbackMs: COUP_FEEDBACK_MS })
  const courtSize = game.court.length
  moves(game, ['a', declare('exchange')])
  assert.equal(advanceCoupFeedback(game, game.decisionId, COUP_FEEDBACK_MS), true)
  assert.equal(applyCoupAction(game, 'b', game.decisionId, pass, COUP_FEEDBACK_MS), undefined)
  const paused = view(game)
  assert.equal(paused.phase, 'feedback')
  assert.equal(paused.courtCount, courtSize - 2)
  assert.equal(paused.choice, null)
  stopCoupGame(game)
  assert.equal(view(game).courtCount, courtSize)
  assert.equal(advanceCoupFeedback(game, paused.decisionId, paused.feedback.endsAt), false)
})

function moves(game, ...steps) {
  for (const [userId, choice] of steps) {
    assert.equal(send(game, userId, choice), undefined, JSON.stringify([userId, choice]))
    assertCards(game)
  }
}

function assertCards(game) {
  const cards = [...game.court, ...game.seats.flatMap(({ hand }) => hand), ...(game.decision?.draws ?? [])]
  assert.equal(cards.length, 15)
  assert.equal(new Set(cards).size, 15)
  for (const role of COUP_ROLES) assert.equal(cards.filter((card) => card.role === role).length, 3)
}

function swapWithCourt(game, userId, slot, role) {
  const hand = seat(game, userId).hand
  const index = game.court.findIndex((card) => card.role === role)
  assert.notEqual(index, -1)
  const card = game.court[index]
  game.court[index] = hand[slot]
  hand[slot] = card
}

test('setup preserves match seats, uses the two-player starting coin, and projects hands by viewer', () => {
  for (let count = 2; count <= 6; count++) {
    const game = match(count, { firstPlayerId: 'b' })
    assertCards(game)
    assert.equal(game.turnOwnerId, 'b')
    assert.equal(game.court.length, 15 - 2 * count)
    const publicState = view(game)
    const player = view(game, 'b')
    assert.equal(publicState.seats[1].coins, count === 2 ? 1 : 2)
    assert.equal(publicState.seats[0].coins, 2)
    assert.equal(publicState.timer.durationMs, 45_000)
    assert.equal(publicState.choice, null)
    assert.deepEqual(publicState.seats.flatMap(({ influence }) => influence), Array(2 * count).fill({ kind: 'face-down' }))
    assert.deepEqual(player.seats[1].influence, seat(game, 'b').hand.map(({ role }) => ({ kind: 'active', role })))
    assert.deepEqual(player.seats[0].influence, publicState.seats[0].influence)
    assert.equal(Object.hasOwn(publicState, 'court'), false)
  }
})

test('declarations enforce targets, affordability and mandatory Coup while allowing bluffs and unlimited coins', () => {
  const game = match()
  const a = seat(game, 'a')
  assert.equal(send(game, 'b', declare('income')), 'NOT_ELIGIBLE')
  assert.equal(send(game, 'a', declare('constructor')), 'INVALID_ACTION')
  assert.equal(send(game, 'a', declare('coup', 'b')), 'INSUFFICIENT_COINS')
  assert.equal(send(game, 'a', declare('steal', 'a')), 'INVALID_TARGET')
  seat(game, 'b').coins = 0
  assert.equal(send(game, 'a', declare('steal', 'b')), 'INVALID_TARGET')
  assert.equal(send(game, 'a', declare('tax', 'b')), 'INVALID_TARGET')
  assert.equal(game.revision, 0)
  a.coins = 9
  seat(game, 'c').coins = 50
  moves(game, ['a', declare('tax')], ['b', pass], ['c', pass])
  assert.equal(a.coins, 12)
  moves(game, ['b', declare('income')])
  assert.equal(send(game, 'c', declare('income')), 'COUP_REQUIRED')
  assert.deepEqual(view(game, 'c').choice.actions, [{ action: 'coup', targetIds: ['a', 'b'] }])
  moves(game, ['c', declare('coup', 'a')])
  assert.equal(view(game, 'a').choice.reason, 'coup')
  moves(game, ['a', reveal(1)])
  assert.equal(seat(game, 'c').coins, 43)
  assert.equal(game.turnOwnerId, 'a')
})

test('the first Foreign Aid block is the only attempt, and unchallenged and proven blocks stop the action', () => {
  for (const outcome of ['unchallenged', 'proven', 'conceded']) {
    const game = match()
    swapWithCourt(game, 'b', 0, 'duke')
    moves(game, ['a', declare('foreign-aid')], ['b', block('duke')])
    assert.equal(send(game, 'c', block('duke')), 'INVALID_ACTION')
    if (outcome === 'unchallenged') moves(game, ['c', pass], ['a', pass])
    else {
      moves(game, ['a', challenge])
      assert.equal(send(game, 'b', prove(2)), 'INVALID_PROOF')
      if (outcome === 'proven') {
        moves(game, ['b', prove(0)])
        assert.equal(view(game, 'a').choice.reason, 'challenge')
        moves(game, ['a', reveal(0)])
      } else moves(game, ['b', concede], ['b', reveal(0)])
    }
    assert.equal(seat(game, 'a').coins, outcome === 'conceded' ? 4 : 2)
    assert.equal(game.turnOwnerId, 'b')
    assert.equal(game.history.filter(({ type }) => type === 'blocked').length, 1)
    assert.equal(view(game).history.some((event) => 'slot' in event && event.type === 'proved'), false)
  }
})

test('Assassinate refunds on a failed action claim before the claimant loses final influence', () => {
  const game = match()
  const a = seat(game, 'a')
  a.coins = 3
  a.hand[1].revealed = true
  swapWithCourt(game, 'a', 0, 'assassin')
  moves(game, ['a', declare('assassinate', 'b')], ['c', challenge])
  assert.deepEqual(view(game, 'a').choice.slots, [0])
  assert.equal(view(game, 'b').choice, null)
  moves(game, ['a', concede])
  assert.equal(a.coins, 3)
  moves(game, ['a', reveal(0)])
  assert.equal(a.coins, 0)
  assert.equal(a.placement, 3)
  assert.equal(game.turnOwnerId, 'b')
  assert.equal(send(game, 'a', declare('income')), 'NOT_ELIGIBLE')
  assert.deepEqual(game.history.filter(({ type }) => type === 'coins').map(({ amount }) => amount), [-3, 3])
})

for (const [attack, cost] of [['coup', 7], ['assassinate', 3]]) {
  test(`${attack} automatically reveals the last influence and plays its feedback before finishing`, () => {
    const game = match(2, { feedbackMs: COUP_FEEDBACK_MS })
    const target = seat(game, 'b')
    seat(game, 'a').coins = cost
    target.hand[0].revealed = true
    moves(game, ['a', declare(attack, 'b')])
    const declaration = view(game, 'b')
    const now = declaration.feedback.endsAt
    assert.equal(declaration.seats[1].influence[1].kind, 'active')
    assert.equal(advanceCoupFeedback(game, declaration.decisionId, now), true)
    if (attack === 'assassinate') {
      for (const phase of ['action-challenge', 'block']) {
        assert.equal(game.decision.phase, phase)
        assert.equal(applyCoupAction(game, 'b', game.decisionId, pass, now), undefined)
      }
    }

    const loss = view(game, 'b')
    assert.equal(loss.phase, 'feedback')
    assert.equal(loss.choice, null)
    assert.equal(loss.timer, null)
    assert.equal(loss.result, null)
    assert.deepEqual(view(game).seats[1].influence[1], { kind: 'revealed', role: target.hand[1].role })
    assert.equal(loss.seats[1].placement, 2)
    const event = loss.history.find(({ id }) => id === loss.feedback.eventId)
    assert.equal(event.type, 'revealed')
    assert.equal(event.slot, 1)
    assert.equal(event.reason, attack)
    assert.equal(advanceCoupFeedback(game, loss.decisionId, loss.feedback.endsAt), true)
    assert.equal(game.result.winnerId, 'a')
  })
}

test('Assassinate preserves the charge and orders both double-loss paths, skipping an impossible second loss', () => {
  for (const scenario of ['failed-challenge', 'failed-block', 'one-card', 'proven-block']) {
    const game = match()
    const b = seat(game, 'b')
    seat(game, 'a').coins = 3
    swapWithCourt(game, 'a', 0, 'assassin')
    if (scenario === 'proven-block') swapWithCourt(game, 'b', 0, 'contessa')
    if (scenario === 'one-card') b.hand[1].revealed = true
    moves(game, ['a', declare('assassinate', 'b')])
    if (scenario === 'failed-block' || scenario === 'proven-block') {
      moves(game, ['b', pass], ['c', pass])
      assert.equal(send(game, 'c', block('contessa')), 'NOT_ELIGIBLE')
      assert.equal(send(game, 'b', block('duke')), 'INVALID_BLOCK')
      moves(game, ['b', block('contessa')], ['a', challenge])
      if (scenario === 'proven-block') moves(game, ['b', prove(0)], ['a', reveal(0)])
      else moves(game, ['b', concede], ['b', reveal(0)])
    } else {
      moves(game, ['b', challenge], ['a', prove(0)], ['b', reveal(0)])
      if (scenario === 'failed-challenge') moves(game, ['b', pass])
    }
    assert.equal(seat(game, 'a').coins, 0)
    assert.equal(game.decision.phase, 'turn')
    assert.equal(game.turnOwnerId, scenario === 'proven-block' ? 'b' : 'c')
    assert.equal(game.history.filter(({ type, userId }) => type === 'revealed' && userId === 'b').length,
      { 'failed-challenge': 2, 'failed-block': 2, 'one-card': 1, 'proven-block': 0 }[scenario])
  }
})

test('Steal collects from a last-influence target before sweeping coins and finishes a two-player match', () => {
  for (const path of ['action', 'block']) {
    const game = match(2)
    const b = seat(game, 'b')
    b.coins = 4
    b.hand[1].revealed = true
    swapWithCourt(game, 'a', 0, 'captain')
    moves(game, ['a', declare('steal', 'b')])
    if (path === 'action') moves(game, ['b', challenge], ['a', prove(0)])
    else moves(game, ['b', pass], ['b', block('ambassador')], ['a', challenge], ['b', concede])
    moves(game, ['b', reveal(0)])
    assert.equal(seat(game, 'a').coins, 3)
    assert.equal(b.coins, 0)
    assert.equal(game.result.winnerId, 'a')
    assert.equal(game.decision, null)
    assert.deepEqual(game.result.standings, [{ userId: 'a', placement: 1 }, { userId: 'b', placement: 2, reason: 'influence' }])
    assert.equal(view(game).seats[0].influence[0].kind, 'face-down')
  }
})

test('Exchange validates exact private choices and preserves revealed slots and card conservation', () => {
  for (const keepCount of [1, 2]) {
    const game = match()
    const a = seat(game, 'a')
    a.hand[0].revealed = keepCount === 1
    const original = [...a.hand]
    moves(game, ['a', declare('exchange')], ['b', pass], ['c', pass])
    const player = view(game, 'a')
    const spectator = view(game)
    assert.equal(player.choice.keepCount, keepCount)
    assert.equal(player.choice.options.length, keepCount + 2)
    assert.equal(spectator.choice, null)
    assert.equal(view(game, 'b').choice, null)
    assert.equal(Object.hasOwn(spectator.pending, 'draws'), false)
    for (const keep of [[], [2, 2], [0, -1], ['1'], Array(keepCount)]) {
      assert.equal(send(game, 'a', { type: 'finish-exchange', keep }), 'INVALID_EXCHANGE')
    }
    const draw = game.decision.draws[0]
    const keep = keepCount === 1 ? [1] : [0, 2]
    moves(game, ['a', { type: 'finish-exchange', keep }])
    assert.equal(a.hand[0], original[0])
    assert.equal(a.hand[1], draw)
    assert.equal(game.turnOwnerId, 'b')
    assert.deepEqual(game.history.at(-1), {
      id: game.history.length, turn: 1, type: 'action-ended', action: 'exchange', actorId: 'a', targetId: undefined, outcome: 'resolved',
    })
  }
})

test('departure preserves an accepted challenge and removes an unresolved block or target as applicable', () => {
  const proof = match(4)
  swapWithCourt(proof, 'a', 0, 'captain')
  moves(proof, ['a', declare('steal', 'b')], ['b', challenge])
  const originalDecision = proof.decisionId
  const bHand = [...seat(proof, 'b').hand]
  assert.equal(departCoupGame(proof, 'b', 5), true)
  assert.equal(proof.decisionId, originalDecision)
  assert.deepEqual(view(proof).seats[1].influence, bHand.map(({ role }) => ({ kind: 'revealed', role })))
  assert.equal(seat(proof, 'b').coins, 0)
  assert.equal(seat(proof, 'b').placement, 4)
  moves(proof, ['a', prove(0)])
  assert.equal(proof.turnOwnerId, 'c')
  assert.equal(seat(proof, 'a').coins, 2)

  const blocking = match(4)
  moves(blocking, ['a', declare('foreign-aid')], ['b', block('duke')], ['c', challenge])
  assert.equal(departCoupGame(blocking, 'b', 5), true)
  assert.equal(blocking.turnOwnerId, 'c')
  assert.equal(seat(blocking, 'a').coins, 4)

  const responding = match()
  moves(responding, ['a', declare('tax')], ['c', pass])
  assert.equal(departCoupGame(responding, 'b', 5), true)
  assert.equal(responding.turnOwnerId, 'c')
  assert.equal(seat(responding, 'a').coins, 5)
  assert.equal(departCoupGame(responding, 'c', 6), true)
  assert.equal(responding.result.winnerId, 'a')
  assert.equal(seat(responding, 'c').placement, 2)
  assert.equal(departCoupGame(responding, 'b', 7), false)
})

test('departing a turn owner or ending early cancels private Exchange and restores the Court', () => {
  for (const cause of ['departure', 'abort']) {
    const game = match()
    moves(game, ['a', declare('exchange')], ['b', pass], ['c', pass])
    const clock = game.decision
    assert.deepEqual(lockCoupClock(game, clock.endsAt), ['a'])
    if (cause === 'departure') {
      assert.equal(departCoupGame(game, 'a', clock.endsAt + 1), true)
      assert.equal(game.turnOwnerId, 'b')
    } else {
      stopCoupGame(game)
      assert.equal(game.result.reason, 'aborted')
      assert.equal(game.result.winnerId, null)
    }
    assert.equal(applyCoupTimeout(game, clock.id, clock.endsAt + 1600), false)
    assertCards(game)
  }
})

test('deadline is exclusive and automatic choices follow turn, proof, loss, and Exchange rules', () => {
  const game = match()
  const a = seat(game, 'a')
  const expire = (owners) => {
    const { id, endsAt } = game.decision
    for (const viewerId of [...owners, undefined]) {
      const { timer } = view(game, viewerId, { now: endsAt - 1 })
      assert.equal(timer.endsAt, endsAt)
      assert.equal(timer.remainingMs, 1)
    }
    assert.equal(lockCoupClock(game, endsAt - 1), null)
    assert.deepEqual(lockCoupClock(game, endsAt), owners)
    assert.equal(view(game, undefined, { now: endsAt }).timer.remainingMs, 0)
    assert.equal(lockCoupClock(game, endsAt), null)
    assert.equal(applyCoupTimeout(game, id, endsAt + 1600), true)
    assertCards(game)
  }
  assert.equal(applyCoupAction(game, 'a', game.decisionId, declare('income'), game.decision.endsAt), 'TIME_EXPIRED')
  expire(['a'])
  assert.equal(a.coins, 3)
  seat(game, 'b').coins = 10
  expire(['b'])
  assert.equal(view(game).pending.targetId, 'c')
  expire(['c'])
  assert.equal(seat(game, 'c').hand[1].revealed, true)
  moves(game, ['c', declare('tax')], ['a', challenge])
  expire(['c'])
  expire(['c'])
  assert.equal(seat(game, 'c').placement, 3)
  const original = [...a.hand]
  moves(game, ['a', declare('exchange')], ['b', pass])
  expire(['a'])
  assert.deepEqual(a.hand, original)
})
