import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseCoupBotAction, coupBotDelay } from './bots.js'
import { advanceCoupFeedback, applyCoupAction, coupClockOwners, coupGameView, createCoupGame } from './game.js'

const seat = (userId, coins, influence, isBot = false) => ({ userId, coins, influence, isBot })
const active = (role) => ({ kind: 'active', role })
const revealed = (role) => ({ kind: 'revealed', role })
const hidden = { kind: 'face-down' }
const first = () => 0

test('bot blocks protect its own influence or keep a threatening rival below Coup', () => {
  const seats = [
    seat('me', 2, [active('duke'), active('contessa')], true),
    seat('actor', 3, [hidden, hidden]),
    seat('other', 2, [hidden, hidden], true),
  ]
  const view = { seats, pending: { action: 'foreign-aid', actorId: 'actor' }, choice: { phase: 'block', roles: ['duke'] } }
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'pass' })
  seats[1].coins = 5
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'block', role: 'duke' })
  seats[1].isBot = true
  seats[2].isBot = false
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'block', role: 'duke' })
  view.pending = { action: 'assassinate', actorId: 'actor', targetId: 'me' }
  view.choice.roles = ['contessa']
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'block', role: 'contessa' })
  view.pending.targetId = 'other'
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'pass' })
})

test('bots can identify an impossible claim but do not challenge on behalf of other players', () => {
  const seats = [
    seat('me', 2, [revealed('contessa'), active('contessa')], true),
    seat('actor', 6, [hidden, hidden]),
    seat('other', 2, [revealed('contessa'), hidden], true),
  ]
  const view = {
    seats, choice: { phase: 'block-challenge' }, pending: {
      action: 'assassinate', actorId: 'actor', targetId: 'other', block: { userId: 'other', role: 'contessa' },
    },
  }
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'pass' })
  view.pending.actorId = 'me'
  assert.deepEqual(chooseCoupBotAction(view, 'me', () => assert.fail('Known bluff should not need a random roll')), { type: 'challenge' })
  view.choice.phase = 'action-challenge'
  view.pending = { action: 'assassinate', actorId: 'actor', targetId: 'other', role: 'assassin' }
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'pass' })
  view.pending.targetId = 'me'
  assert.deepEqual(chooseCoupBotAction(view, 'me', first), { type: 'challenge' })
})

test('bot thinking delays vary by phase and fit the available time in both paces', () => {
  for (const pace of ['slow', 'fast']) {
    for (const phase of ['turn', 'action-challenge', 'block', 'block-challenge', 'proof', 'influence-loss', 'exchange']) {
      const min = coupBotDelay(phase, pace, first)
      const max = coupBotDelay(phase, pace, (limit) => limit - 1)
      assert.ok(min >= 1000 && max > min && max < 7000)
    }
  }
})

test('bot-only simulations complete across seat counts with legal actions and private projections', () => {
  for (const count of [2, 4, 6]) {
    for (let seed = 1; seed <= 12; seed++) {
      let rng = seed
      const pickIndex = (limit) => {
        rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
        return Math.floor(rng / 2 ** 32 * limit)
      }
      const game = createCoupGame({
        roomId: 'sim', matchId: 'sim', firstPlayerId: '0', now: 0, pace: seed % 2 ? 'fast' : 'slow', pickIndex,
        players: Array.from({ length: count }, (_, index) => ({ userId: String(index), displayName: String(index), isBot: true })),
      })
      let startedAt = 0
      let decisionId
      let decisions = []
      for (let step = 0; step < 500 && !game.result; step++) {
        if (game.decision.phase === 'feedback') {
          startedAt = game.decision.endsAt
          assert.equal(advanceCoupFeedback(game, game.decisionId, startedAt), true)
          continue
        }
        if (decisionId !== game.decisionId) {
          decisionId = game.decisionId
          decisions = coupClockOwners(game).map((userId) => ({
            userId, now: startedAt + coupBotDelay(game.decision.phase, game.pace, pickIndex),
          })).sort((left, right) => left.now - right.now)
        }
        assert.ok(decisions.length > 0, `No decision at step ${step}`)
        const { userId, now } = decisions.shift()
        const view = coupGameView(game, userId)
        assert.ok(view.seats.filter((seat) => seat.userId !== userId)
          .every((seat) => seat.influence.every(({ kind }) => kind !== 'active')))
        const choice = chooseCoupBotAction(view, userId, pickIndex)
        assert.equal(applyCoupAction(game, userId, decisionId, choice, now), undefined, JSON.stringify(choice))
        startedAt = now
      }
      assert.equal(game.result?.reason, 'last-survivor', `${count} seats, seed ${seed}`)
      assert.equal(game.result.standings.length, count)
    }
  }
})
