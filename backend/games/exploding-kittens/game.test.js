import assert from 'node:assert/strict'
import test from 'node:test'
import { EXPLODING_KITTENS_CARDS, EXPLODING_KITTENS_FEEDBACK, EXPLODING_KITTENS_TIMING } from '../../../shared/exploding-kittens-game.mjs'
import { dealPartyPack } from './deck.js'
import {
  advanceExplodingKittensFeedback, applyExplodingKittensAction, createExplodingKittensGame, departExplodingKittensGame,
  expireExplodingKittensChoice, explodingKittensView, lockExplodingKittensClock, stopExplodingKittensGame,
} from './game.js'

function fixture(pace = 'chill') {
  let serial = 0
  const makeId = () => `card-${++serial}`
  const players = ['a', 'b', 'c', 'd'].map(userId => ({ userId, displayName: userId.toUpperCase(), isConnected: true }))
  let now = 0
  const game = createExplodingKittensGame({
    roomId: 'room', matchId: 'match', players, firstPlayerId: 'a', pace, now, makeId, pickIndex: () => 0,
  })
  function feedback() {
    now = game.decision.endsAt
    assert.equal(advanceExplodingKittensFeedback(game, game.decision.id, now), true)
  }
  feedback()
  return {
    game, feedback,
    hand(id, ...kinds) {
      const seat = game.seats.find(seat => seat.userId === id)
      seat.hand = kinds.map(kind => ({ id: makeId(), kind, variantIndex: 0 }))
      return seat.hand
    },
    card(kind) { return { id: makeId(), kind, variantIndex: 0 } },
    view: (id) => explodingKittensView(game, id, players, undefined, now),
    action(id, command, decisionId = game.decision.id) {
      return applyExplodingKittensAction(game, id, decisionId, command, now)
    },
    pass(...ids) {
      for (const id of ids) assert.equal(this.action(id, { type: 'pass' }), null)
    },
    spendTime(ms) { now += ms },
    lock() { now = game.decision.endsAt; return lockExplodingKittensClock(game, now) },
    expire() { return expireExplodingKittensChoice(game, game.decision.id, now + 1600) },
    depart(id) { return departExplodingKittensGame(game, id, now) },
  }
}

function playCard(f, id, card, targetId) {
  assert.equal(f.action(id, { type: 'play-card', cardId: card.id, targetId }), null)
}

function playCats(f, id, combo, cards, { targetId, wanted, feralAs } = {}) {
  return f.action(id, { type: 'play-combo', combo, cardIds: cards.map(card => card.id), targetId, wanted, feralAs })
}

test('Party Pack deals the correct deck and balanced art for every seated count', () => {
  const pileSizes = [29, 22, 38, 31, 24, 17, 54, 47, 40]
  for (let count = 2; count <= 10; count++) {
    let id = 0
    const { hands, draw } = dealPartyPack(count, { makeId: () => String(++id), pickIndex: () => 0 })
    assert.equal(draw.length, pileSizes[count - 2])
    assert.equal(hands.length, count)
    assert.ok(hands.every(hand => hand.length === 8 && hand[0].kind === 'defuse' && hand.every(card => card.kind !== 'kitten')))
    const cards = [...hands.flat(), ...draw]
    assert.equal(new Set(cards.map(card => card.id)).size, cards.length)
    for (const [kind, [paw, plain, variants]] of Object.entries(EXPLODING_KITTENS_CARDS)) {
      const quantity = kind === 'kitten' ? count - 1 : count <= 3 ? paw : count <= 7 ? plain : paw + plain
      const copies = cards.filter(card => card.kind === kind)
      assert.equal(copies.length, quantity, `${kind} at ${count} seats`)
      const uses = new Map()
      for (const { variantIndex } of copies) {
        assert.ok(variantIndex >= 0 && variantIndex < variants)
        uses.set(variantIndex, (uses.get(variantIndex) ?? 0) + 1)
      }
      assert.equal(uses.size, quantity < variants ? 1 : variants)
      assert.ok(Math.max(...uses.values()) - Math.min(...uses.values()) <= 1)
    }
  }
  assert.throws(() => dealPartyPack(11), RangeError)
})

test('Nope is decision-scoped, restores a countered play, and preserves the normal turn clock', () => {
  const f = fixture('slow')
  const [shuffle] = f.hand('a', 'shuffle')
  const [nope] = f.hand('b', 'nope')
  const [yup] = f.hand('c', 'nope')
  f.spendTime(5000)
  assert.equal(f.view('a').timer.remainingMs, 40_000)
  playCard(f, 'a', shuffle)
  const playId = f.view().reaction.playId
  const first = f.game.decision.id
  assert.equal(f.view().timer.durationMs, EXPLODING_KITTENS_TIMING.slow.reactionMs)
  assert.deepEqual(f.view('d').choice.nopeCardIds, [])
  assert.deepEqual(f.view().reaction.pendingUserIds, ['b', 'c', 'd'])
  assert.deepEqual(f.view('b').reaction, f.view('d').reaction)
  f.pass('d')
  assert.equal(f.view('d').choice.passed, true)
  assert.deepEqual(f.view().reaction.pendingUserIds, ['b', 'c'])
  assert.equal(f.action('b', { type: 'nope', cardId: nope.id }), null)
  assert.deepEqual(f.view().reaction.pendingUserIds, ['a', 'c', 'd'])
  assert.equal(f.view().history.at(-1).reactionTo, playId)
  const nopeId = f.view().history.at(-1).id
  assert.equal(f.action('c', { type: 'nope', cardId: yup.id }, first), 'STALE_DECISION')
  assert.equal(f.action('c', { type: 'nope', cardId: yup.id }), null)
  assert.deepEqual(f.view().reaction.responses.map(({ actorId, type }) => [actorId, type]), [['b', 'nope'], ['c', 'yup']])
  assert.equal(f.view().history.at(-1).reactionTo, nopeId)
  assert.equal(f.view('d').choice.passed, false)
  f.pass('a', 'b', 'd')
  assert.equal(f.game.decision.phase, 'turn')
  assert.equal(f.game.remainingMs, 40_000)
  assert.equal(f.view().timer.remainingMs, 40_000)
  assert.deepEqual(f.game.discard.map(card => card.kind), ['nope', 'nope', 'shuffle'])
  assert.equal(f.game.history.at(-1).type, 'shuffle')
})

test('a Nope cancels all five Cats at the Chill deadline and resolves exactly once', () => {
  const f = fixture()
  const cats = f.hand('a', 'beard', 'cattermelon', 'potato', 'rainbow', 'taco')
  const [nope] = f.hand('b', 'nope')
  assert.equal(f.view().timer, null)
  assert.equal(playCats(f, 'a', 'retrieve', cats), null)
  assert.equal(f.view().timer.durationMs, 10_000)
  f.spendTime(1000)
  assert.equal(f.view().timer.remainingMs, 9000)
  assert.equal(f.view('b').timer.remainingMs, 9000)
  assert.equal(f.action('b', { type: 'nope', cardId: nope.id }), null)
  f.pass('c')
  assert.deepEqual(f.lock(), ['a', 'd'])
  assert.equal(f.view().timer.remainingMs, 0)
  assert.deepEqual(f.view().reaction.pendingUserIds, [])
  assert.equal(f.action('a', { type: 'pass' }), 'TIME_EXPIRED')
  assert.equal(f.expire(), true)
  assert.equal(f.expire(), false)
  assert.equal(f.view('a').choice.type, 'turn')
  assert.equal(f.game.discard.length, 6)
  assert.equal(f.game.history.at(-1).type, 'canceled')
})

test('Attack stacks outstanding turns, Skip pays one, and clockwise play starts after the attacked seat', () => {
  const f = fixture()
  const [targeted] = f.hand('a', 'targeted')
  const [skip, counter] = f.hand('c', 'skip', 'attack')
  playCard(f, 'a', targeted, 'c')
  assert.deepEqual(f.view().reaction.attack, { targetId: 'c', owedTurns: 2 })
  assert.deepEqual(f.view().attackStack, [])
  f.pass('b', 'c', 'd')
  assert.deepEqual([f.game.actorId, f.game.owed], ['c', 2])
  playCard(f, 'c', skip)
  f.pass('a', 'b', 'd')
  assert.deepEqual([f.game.actorId, f.game.owed], ['c', 1])
  playCard(f, 'c', counter)
  assert.deepEqual(f.view().reaction.attack, { targetId: 'd', owedTurns: 3 })
  assert.deepEqual(f.view().attackStack.map(attack => [attack.card.id, attack.remainingTurns]), [[targeted.id, 1]])
  f.pass('a', 'b', 'd')
  assert.deepEqual([f.game.actorId, f.game.owed], ['d', 3])
  assert.deepEqual(f.view().attackStack.map(attack => [attack.card.id, attack.remainingTurns]), [[targeted.id, 1], [counter.id, 2]])
  f.game.draw = [f.card('skip'), f.card('defuse'), f.card('favor')]
  for (const outstanding of [2, 1]) {
    assert.equal(f.action('d', { type: 'draw' }), null)
    assert.deepEqual([f.game.actorId, f.game.owed], ['d', outstanding])
    assert.deepEqual(f.view().attackStack.map(attack => [attack.card.id, attack.remainingTurns]), [[counter.id, outstanding]])
  }
  assert.equal(f.action('d', { type: 'draw' }), null)
  assert.equal(f.game.actorId, 'a')
  assert.deepEqual(f.view().attackStack, [])
})

test('Targeted Attack can target its actor and stacks remaining turns', () => {
  const f = fixture()
  const [targeted, counter, favor] = f.hand('a', 'targeted', 'targeted', 'favor')
  f.game.draw = Array.from({ length: 4 }, () => f.card('skip'))
  assert.equal(f.action('a', { type: 'play-card', cardId: favor.id, targetId: 'a' }), 'INVALID_PLAY')
  playCard(f, 'a', targeted, 'a')
  f.pass('b', 'c', 'd')
  assert.deepEqual([f.game.actorId, f.game.owed, f.game.draw.length], ['a', 2, 4])
  assert.equal(f.action('a', { type: 'draw' }), null)
  playCard(f, 'a', counter, 'a')
  f.pass('b', 'c', 'd')
  assert.deepEqual([f.game.actorId, f.game.owed, f.game.draw.length], ['a', 3, 3])
  for (let turn = 0; turn < 3; turn++) assert.equal(f.action('a', { type: 'draw' }), null)
  assert.deepEqual([f.game.actorId, f.game.owed], ['b', 1])
})

test('Kitten reveal, automatic Defuse, and secret one-based reinsertion end only one owed turn', () => {
  const f = fixture()
  const [attack] = f.hand('a', 'attack')
  const [bottom, defuse] = f.hand('b', 'bottom', 'defuse')
  const cards = [f.card('skip'), f.card('favor'), f.card('kitten')]
  f.game.draw = cards.slice()
  playCard(f, 'a', attack)
  f.pass('b', 'c', 'd')
  playCard(f, 'b', bottom)
  f.pass('a', 'c', 'd')
  assert.equal(f.view().revealedKitten.id, cards[2].id)
  assert.equal(f.view().feedback.beat, 'reveal')
  f.feedback()
  assert.equal(f.view().feedback.beat, 'defuse')
  f.feedback()
  assert.deepEqual(f.view('b').choice, { type: 'insert', positions: 3 })
  assert.equal(f.view('c').choice, null)
  assert.equal(f.game.discard[0], defuse)
  assert.equal(f.action('b', { type: 'insert', position: 0 }), 'INVALID_POSITION')
  assert.equal(f.action('b', { type: 'insert', position: 2 }), null)
  assert.deepEqual(f.game.draw, [cards[0], cards[2], cards[1]])
  assert.deepEqual(Object.keys(f.view().history.at(-1)).sort(), ['actorId', 'id', 'type'])
  assert.equal(f.view('b').privateEvents.at(-1).position, 2)
  assert.deepEqual(f.view('c').privateEvents, [])
  f.feedback()
  assert.deepEqual([f.game.actorId, f.game.owed], ['b', 1])
})

test('explosion reveals the eliminated hand and records a sole survivor', () => {
  const players = [{ userId: 'a' }, { userId: 'b' }]
  const game = createExplodingKittensGame({ roomId: 'room', players, firstPlayerId: 'a', now: 0, pickIndex: () => 0 })
  game.seats[0].hand = [{ id: 'last-card', kind: 'nope', variantIndex: 0 }]
  game.draw = [{ id: 'kitten', kind: 'kitten', variantIndex: 0 }]
  advanceExplodingKittensFeedback(game, game.decisionId, EXPLODING_KITTENS_FEEDBACK.deal)
  assert.equal(applyExplodingKittensAction(game, 'a', game.decisionId, { type: 'draw' }, 1000), null)
  const explosionAt = game.decision.endsAt
  advanceExplodingKittensFeedback(game, game.decisionId, explosionAt)
  assert.deepEqual(explodingKittensView(game).discard.map(card => card.id), ['kitten', 'last-card'])
  assert.equal(game.decision.endsAt - explosionAt, 1000)
  assert.equal(advanceExplodingKittensFeedback(game, game.decisionId, game.decision.endsAt - 1), false)
  assert.equal(game.result, null)
  advanceExplodingKittensFeedback(game, game.decisionId, game.decision.endsAt)
  assert.equal(game.result.winnerId, 'b')
  assert.deepEqual(game.result.placements.map(entry => entry.reason), ['winner', 'exploded'])
})

test('the sole survivor keeps the win when leaving during the last explosion animation', () => {
  const game = createExplodingKittensGame({
    roomId: 'room', players: [{ userId: 'a' }, { userId: 'b' }], firstPlayerId: 'a', now: 0,
  })
  game.seats[0].hand = []
  game.draw = [{ id: 'kitten', kind: 'kitten', variantIndex: 0 }]
  advanceExplodingKittensFeedback(game, game.decisionId, game.decision.endsAt)
  applyExplodingKittensAction(game, 'a', game.decisionId, { type: 'draw' }, 1000)
  advanceExplodingKittensFeedback(game, game.decisionId, game.decision.endsAt)
  assert.equal(game.decision.beat, 'explode')
  assert.equal(departExplodingKittensGame(game, 'b', game.decision.endsAt - 1), false)
  assert.equal(game.result, null)
  advanceExplodingKittensFeedback(game, game.decisionId, game.decision.endsAt)
  assert.equal(game.result.winnerId, 'b')
  assert.equal(game.result.placements[0].reason, 'winner')
})

test('Future choices are private, reject malformed permutations, and keep the original deck on timeout', () => {
  const f = fixture('fast')
  const [see, alter, anotherAlter] = f.hand('a', 'see', 'alter', 'alter')
  const cards = [f.card('skip'), f.card('kitten'), f.card('shuffle'), f.card('defuse')]
  f.game.draw = cards.slice()
  playCard(f, 'a', see)
  f.pass('b', 'c', 'd')
  assert.deepEqual(f.view('a').choice.cards, cards.slice(0, 3))
  assert.equal(f.view('b').choice, null)
  assert.ok(!JSON.stringify(f.view()).includes(cards[1].id))
  f.spendTime(4000)
  assert.equal(f.action('a', { type: 'done-peek' }), null)
  assert.equal(f.game.remainingMs, 26_000)
  playCard(f, 'a', alter)
  f.pass('b', 'c', 'd')
  assert.equal(f.action('a', { type: 'reorder', cardIds: [cards[0].id, cards[0].id, cards[2].id] }), 'INVALID_ORDER')
  assert.equal(f.action('a', { type: 'reorder', cardIds: [cards[2].id, cards[1].id, cards[0].id] }), null)
  const ordered = f.game.draw.slice()
  assert.deepEqual(ordered, [cards[2], cards[1], cards[0], cards[3]])
  playCard(f, 'a', anotherAlter)
  f.pass('b', 'c', 'd')
  assert.deepEqual(f.lock(), ['a'])
  assert.equal(f.action('a', { type: 'reorder', cardIds: ordered.slice(0, 3).map(card => card.id) }), 'TIME_EXPIRED')
  assert.equal(f.expire(), true)
  assert.deepEqual(f.game.draw, ordered)
})

test('two and three Cats steal privately, effect cards cannot pay, and a Kitten cannot be requested', () => {
  const f = fixture()
  const [cat, feral, beard, beard2, feral2, skip, skip2] = f.hand('a', 'taco', 'feral', 'beard', 'beard', 'feral', 'skip', 'skip')
  const [random, defuse] = f.hand('b', 'nope', 'defuse')
  assert.equal(playCats(f, 'a', 'pair', [skip, skip2], { targetId: 'b' }), 'INVALID_PLAY')
  assert.equal(playCats(f, 'a', 'pair', [cat, cat], { targetId: 'b' }), 'INVALID_PLAY')
  assert.equal(playCats(f, 'a', 'pair', [cat, feral], { targetId: 'b' }), null)
  f.pass('b', 'c', 'd')
  assert.equal(f.view('a').hand.at(-1), random)
  assert.deepEqual(f.view('a').privateEvents, f.view('b').privateEvents)
  assert.equal(f.view('b').privateEvents.at(-1).card, random)
  assert.ok(!JSON.stringify(f.view('c')).includes(random.id))
  assert.equal(f.view('a').feedback.beat, 'transfer')
  assert.equal(f.view('a').choice, null)
  assert.equal(f.view('b').choice, null)
  assert.equal(f.action('a', { type: 'draw' }), 'FEEDBACK_PENDING')
  assert.equal(f.action('b', { type: 'draw' }), 'FEEDBACK_PENDING')
  assert.equal(advanceExplodingKittensFeedback(f.game, f.game.decision.id, f.game.decision.endsAt - 1), false)
  f.feedback()
  assert.equal(playCats(f, 'a', 'triple', [beard, beard2, feral2], { targetId: 'b', wanted: 'kitten' }), 'INVALID_PLAY')
  assert.equal(playCats(f, 'a', 'triple', [beard, beard2, feral2], { targetId: 'b', wanted: 'defuse' }), null)
  f.pass('b', 'c', 'd')
  assert.equal(f.view('a').hand.at(-1), defuse)
  assert.deepEqual(f.view('b').hand, [])
  assert.ok(!JSON.stringify(f.view()).includes(defuse.id))
  const observer = explodingKittensView(f.game, undefined, [], 'b')
  assert.deepEqual(observer.privateEvents, [])
  assert.ok(!JSON.stringify(observer).includes(defuse.id))
  f.depart('b')
  assert.deepEqual(f.view('b').privateEvents.map(event => event.card), [random, defuse])
  stopExplodingKittensGame(f.game)
  assert.deepEqual(f.view('a').privateEvents.map(event => event.card), [random, defuse])
  assert.deepEqual(f.view('c').privateEvents, [])
})

test('five Cats allow any discard only after Nope resolves, including a used card or Kitten', () => {
  const f = fixture()
  const cards = f.hand('a', 'beard', 'cattermelon', 'potato', 'rainbow', 'feral', 'nope', 'defuse')
  const [nope] = f.hand('b', 'nope')
  const kitten = f.card('kitten')
  f.game.discard = [kitten]
  assert.equal(playCats(f, 'a', 'retrieve', cards.slice(0, 5)), null)
  assert.equal(f.action('a', { type: 'take-discard', cardId: kitten.id }), 'CANNOT_REACT')
  assert.equal(f.action('b', { type: 'nope', cardId: nope.id }), null)
  assert.equal(f.action('a', { type: 'nope', cardId: cards[5].id }), null)
  f.pass('b', 'c', 'd')
  assert.equal(f.view('a').choice.cards[0], cards[5])
  assert.equal(f.view('b').choice, null)
  assert.equal(f.action('b', { type: 'take-discard', cardId: kitten.id }), 'NOT_YOUR_DECISION')
  assert.equal(f.action('a', { type: 'take-discard', cardId: kitten.id }), null)
  f.feedback()
  f.feedback()
  assert.equal(f.view('a').choice.type, 'insert')
})

test('a retrieved discard is public during feedback and resumes the same turn clock', () => {
  const f = fixture('fast')
  const cats = f.hand('a', 'beard', 'cattermelon', 'potato', 'rainbow', 'taco')
  const retrieved = f.card('skip')
  f.game.discard = [retrieved]
  f.spendTime(4000)
  assert.equal(playCats(f, 'a', 'retrieve', cats), null)
  f.pass('b', 'c', 'd')
  assert.equal(f.action('a', { type: 'take-discard', cardId: retrieved.id }), null)
  assert.equal(f.view('b').feedback.beat, 'retrieve')
  assert.deepEqual(f.view().history.at(-1).card, retrieved)
  assert.deepEqual(f.view('a').hand, [retrieved])
  assert.equal(f.view('a').choice, null)
  assert.equal(f.game.decision.durationMs, EXPLODING_KITTENS_FEEDBACK.retrieve)
  f.feedback()
  assert.equal(f.view('a').choice.type, 'turn')
  assert.equal(f.view('a').timer.remainingMs, 26_000)
})

test('Favor lets the target give a card, then timed defaults handle Favor, insertion, and a top draw', () => {
  const f = fixture('fast')
  const [favor, secondFavor, defuse] = f.hand('a', 'favor', 'favor', 'defuse')
  const [skip, nope] = f.hand('b', 'skip', 'nope')
  f.spendTime(2500)
  playCard(f, 'a', favor, 'b')
  f.pass('b', 'c', 'd')
  assert.equal(f.view('a').choice, null)
  assert.deepEqual(f.view('b').choice.cards, [skip, nope])
  assert.equal(f.action('b', { type: 'give-favor', cardId: nope.id }), null)
  assert.equal(f.view('a').hand.at(-1), nope)
  assert.equal(f.view('a').timer, null)
  f.feedback()
  assert.equal(f.view('a').timer.remainingMs, 27_500)
  playCard(f, 'a', secondFavor, 'b')
  f.pass('b', 'c', 'd')
  assert.deepEqual(f.lock(), ['b'])
  assert.equal(f.expire(), true)
  assert.equal(f.view('a').hand.at(-1), skip)
  assert.equal(f.view('a').feedback.beat, 'transfer')
  f.feedback()
  const kitten = f.card('kitten')
  f.game.draw = [kitten, f.card('shuffle')]
  assert.deepEqual(f.lock(), ['a'])
  assert.equal(f.expire(), true)
  f.feedback()
  f.feedback()
  assert.equal(f.game.discard[0], defuse)
  assert.deepEqual(f.lock(), ['a'])
  assert.equal(f.expire(), true)
  assert.equal(f.game.draw[0], kitten)
  f.feedback()
  assert.equal(f.game.actorId, 'b')
})

test('forfeits hide hands, repair Future decisions, cancel targeted actions and leave End Early distinct', () => {
  const f = fixture()
  const [alter, favor] = f.hand('a', 'alter', 'favor')
  const [secret] = f.hand('b', 'defuse')
  f.game.draw = [f.card('kitten'), f.card('skip'), f.card('kitten'), f.card('kitten')]
  playCard(f, 'a', alter)
  f.pass('b', 'c', 'd')
  const old = f.game.decisionId
  assert.equal(f.depart('b'), true)
  assert.equal(f.game.draw.length, 3)
  assert.equal(f.action('a', { type: 'reorder', cardIds: f.game.draw.map(card => card.id) }, old), 'STALE_DECISION')
  assert.ok(!JSON.stringify(f.view()).includes(secret.id))
  assert.equal(f.action('a', { type: 'reorder', cardIds: f.game.draw.map(card => card.id) }), null)
  playCard(f, 'a', favor, 'c')
  assert.equal(f.depart('c'), true)
  assert.equal(f.view().phase, 'turn')
  assert.equal(f.view().history.at(-1).type, 'canceled')
  assert.equal(stopExplodingKittensGame(f.game), true)
  assert.equal(f.game.result.reason, 'end-early')
  assert.equal(f.game.result.winnerId, null)
})

test('complete draw-driven games conserve every card and produce one winner for 2 through 10 players', () => {
  for (let count = 2; count <= 10; count++) {
    const players = Array.from({ length: count }, (_, index) => ({ userId: `seat-${index}` }))
    const game = createExplodingKittensGame({ roomId: 'room', players, firstPlayerId: players[0].userId, now: 0 })
    const total = game.draw.length + count * 8
    let now = 0
    let steps = 0
    while (!game.result && steps++ < 500) {
      const { phase, id, endsAt } = game.decision
      if (phase === 'feedback') {
        now = endsAt
        assert.equal(advanceExplodingKittensFeedback(game, id, now), true)
      } else {
        const action = phase === 'insert' ? { type: 'insert', position: 1 } : { type: 'draw' }
        assert.equal(applyExplodingKittensAction(game, game.actorId, id, action, ++now), null)
      }
      const cards = [...game.draw, ...game.discard, ...game.removed, ...game.seats.flatMap(seat => seat.hand)]
      if (game.pendingKitten) cards.push(game.pendingKitten.card)
      assert.equal(cards.length, total)
      assert.equal(new Set(cards.map(card => card.id)).size, total)
    }
    assert.equal(game.result?.reason, 'winner')
    assert.equal(game.result.placements.length, count)
    assert.equal(game.result.placements.filter(({ reason }) => reason === 'winner').length, 1)
  }
})
