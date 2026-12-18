import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { avatarUnlockEvents } from '../../auth/avatar-unlock-events.js'
import User from '../../models/User.js'
import { applySecretHitlerActionWithAvatars } from './avatar-unlocks.js'
import {
  advanceSecretHitlerExecutiveFeedback, advanceSecretHitlerRoundFeedback, applySecretHitlerAction,
  applySecretHitlerTimeout, createSecretHitlerGame, secretHitlerClockOwners, secretHitlerGameView,
} from './game.js'

function setup(count = 5) {
  const players = Array.from({ length: count }, (_, index) => ({ userId: `p${index}`, displayName: `Player ${index}` }))
  return createSecretHitlerGame({ roomId: 'room', players, firstPresidentId: 'p2', pickIndex: (max) => max - 1 })
}

const view = (game, userId) => secretHitlerGameView(game, userId)
const act = (game, userId, type, details) => {
  assert.equal(applySecretHitlerAction(game, userId, game.decisionId, { type, ...details }), undefined)
  while (advanceSecretHitlerRoundFeedback(game)) {
    // These rules tests skip the display time between decisions.
  }
}

function elect(game, target = view(game, game.presidentId).private.decision.targetUserIds.find((id) => id !== 'p0'), yes = Infinity) {
  act(game, game.presidentId, 'nominate', { targetUserId: target })
  for (const [index, seat] of game.seats.filter(({ alive }) => alive).entries()) {
    act(game, seat.userId, 'vote', { vote: index < yes ? 'ja' : 'nein' })
  }
}

function discard(game, userId, index = 0) {
  act(game, userId, 'discard', { policyId: view(game, userId).private.decision.policies[index].id })
}

const policies = (...parties) => parties.map((party) => ({ party }))

test('Ttubie is awarded immediately to the player who chooses the execution', async (t) => {
  const ttubie = '6b24d0281c4bcccd26232e89'
  const setupExecution = () => {
    const game = setup()
    game.phase = 'executive-action'
    game.power = 'execution'
    game.seats[3].userId = ttubie
    game.seats[3].displayName = 'Renamed player'
    return game
  }
  const write = t.mock.method(User, 'findOneAndUpdate', ({ _id }, { $addToSet }) => ({
    lean: async () => {
      assert.equal(_id, 'p2')
      assert.deepEqual($addToSet.avatarUnlocks.$each, [avatar.ttubi])
      return { avatarUnlocks: [] }
    },
  }))
  const action = { type: 'use-power', targetUserId: ttubie }
  const game = setupExecution()
  assert.equal(applySecretHitlerActionWithAvatars(game, 'p1', game.decisionId, action), 'ACTION_UNAVAILABLE')
  applySecretHitlerTimeout(setupExecution())
  const botGame = setupExecution()
  botGame.seats[2].isBot = true
  assert.equal(applySecretHitlerActionWithAvatars(botGame, 'p2', botGame.decisionId, action), undefined)
  assert.equal(write.mock.callCount(), 0)

  const notice = once(avatarUnlockEvents, 'unlocked', { signal: AbortSignal.timeout(2000) })
  const decisionId = game.decisionId
  assert.equal(applySecretHitlerActionWithAvatars(game, 'p2', decisionId, action), undefined)
  assert.equal(game.seats[3].alive, false)
  assert.equal(game.result, null)
  assert.equal(applySecretHitlerActionWithAvatars(game, 'p2', decisionId, action), 'STALE_DECISION')
  assert.deepEqual(await notice, ['p2', { ids: [avatar.ttubi], matchId: undefined }])
  assert.equal(write.mock.callCount(), 1)
})

test('timeout nominates clockwise and casts Ja only for living players who have not voted', () => {
  const game = setup(7)
  game.presidentId = 'p5'
  game.lastGovernment = { presidentId: 'p0', chancellorId: 'p6' }
  game.seats[1].alive = false
  assert.equal(applySecretHitlerTimeout(game), undefined)
  assert.equal(game.chancellorId, 'p2')
  act(game, 'p5', 'vote', { vote: 'nein' })
  assert.ok(!secretHitlerClockOwners(game).includes('p5'))
  assert.ok(!secretHitlerClockOwners(game).includes('p1'))
  assert.equal(applySecretHitlerTimeout(game), undefined)
  const { ballots, elected } = game.history.at(-1)
  assert.equal(elected, true)
  assert.deepEqual(ballots.map(({ userId, vote }) => [userId, vote]), [
    ['p0', 'ja'], ['p2', 'ja'], ['p3', 'ja'], ['p4', 'ja'], ['p5', 'nein'], ['p6', 'ja'],
  ])
})

test('timeout uses the leftmost policy for each legislative decision and refuses a veto', () => {
  const game = setup()
  game.policies.fascist = 5
  game.deck = policies('fascist', 'liberal', 'fascist', 'liberal', 'liberal', 'liberal')
  elect(game, 'p3')
  applySecretHitlerTimeout(game)
  assert.equal(view(game, 'p2').private.history.at(-1).party, 'fascist')
  advanceSecretHitlerRoundFeedback(game)
  assert.deepEqual(view(game, 'p3').private.decision.policies.map(({ party }) => party), ['liberal', 'fascist'])
  act(game, 'p3', 'request-veto')
  applySecretHitlerTimeout(game)
  assert.equal(game.history.at(-1).accepted, false)
  advanceSecretHitlerRoundFeedback(game)
  applySecretHitlerTimeout(game)
  const policy = game.history.findLast(({ type }) => type === 'policy')
  assert.equal(policy.party, 'liberal')
})

test('power timeouts preserve the peeked deck and pick the next eligible clockwise seat', () => {
  for (const power of ['policy-peek', 'investigate-loyalty', 'special-election', 'execution']) {
    const game = setup()
    game.phase = 'executive-action'
    game.power = power
    game.seats[3].alive = false
    game.investigated.add('p4')
    const deck = structuredClone(game.deck)
    const target = power === 'investigate-loyalty' ? 'p0' : 'p4'
    if (power === 'policy-peek') game.privateHistory.get('p2').push({ policies: game.deck.slice(0, 3).map(({ party }) => party) })
    assert.equal(applySecretHitlerTimeout(game), undefined)
    assert.equal(game.phase, 'executive-feedback')
    assert.equal(game.history.at(-1).targetUserId, power === 'policy-peek' ? undefined : target)
    assert.deepEqual(game.deck, deck)
    if (power === 'execution') assert.equal(game.seats[4].alive, false)
    if (power === 'special-election') assert.equal(game.executiveFeedback.specialPresidentId, target)
  }
})

test('deals the right roles and briefing for all six rosters, with a fixed board and a 17-policy deck', () => {
  for (const [index, fascists] of [1, 1, 2, 2, 3, 3].entries()) {
    const count = index + 5
    const game = setup(count)
    assert.equal(game.board, ['5-6', '7-8', '9-10'][Math.floor(index / 2)])
    assert.equal(game.deck.length, 17)
    assert.equal(game.deck.filter(({ party }) => party === 'liberal').length, 6)
    assert.equal(game.seats.filter(({ role }) => role === 'hitler').length, 1)
    assert.equal(game.seats.filter(({ role }) => role === 'fascist').length, fascists)
    assert.equal(view(game, 'p0').private.knownRoles.length, count <= 6 ? 1 : 0)
    assert.equal(view(game, 'p1').private.knownRoles.length, fascists)
    assert.equal(view(game, `p${count - 1}`).private.knownRoles.length, 0)
    assert.equal(view(game, 'spectator').private, null)
    assert.equal(view(game).seats.some((seat) => 'role' in seat), false)
  }
})

test('keeps ballots sealed through the last vote, rejects repeats, and treats a tie as a rejection', () => {
  const game = setup(6)
  const nomination = game.decisionId
  act(game, 'p2', 'nominate', { targetUserId: 'p3' })
  assert.equal(applySecretHitlerAction(game, 'p0', nomination, { type: 'vote', vote: 'ja' }), 'STALE_DECISION')
  const election = game.decisionId
  for (let index = 0; index < 5; index++) act(game, `p${index}`, 'vote', { vote: index < 3 ? 'ja' : 'nein' })
  assert.equal(game.decisionId, election)
  assert.equal(view(game, 'p5').private.vote, null)
  assert.equal(view(game).history.some(({ type }) => type === 'election'), false)
  assert.equal(applySecretHitlerAction(game, 'p0', election, { type: 'vote', vote: 'nein' }), 'ACTION_UNAVAILABLE')
  act(game, 'p5', 'vote', { vote: 'nein' })
  const outcome = view(game).history.find(({ type }) => type === 'election')
  assert.equal(outcome.ballots.length, 6)
  assert.equal(outcome.hitlerCheck, null)
  assert.equal(outcome.elected, false)
  assert.equal(game.electionTracker, 1)
  assert.equal(game.presidentId, 'p3')
})

test('keeps the last elected government through rejection and drops the presidential limit at five living seats', () => {
  const game = setup(6)
  elect(game, 'p4')
  discard(game, 'p2')
  discard(game, 'p4')
  elect(game, 'p5', 0)
  assert.deepEqual(game.lastGovernment, { presidentId: 'p2', chancellorId: 'p4' })
  assert.deepEqual(view(game).termLimitedChancellorIds, ['p2', 'p4'])
  assert.equal(view(game).eligibleChancellorIds.includes('p2'), false)
  game.seats[5].alive = false
  assert.equal(view(game).eligibleChancellorIds.includes('p2'), true)
  assert.equal(view(game).eligibleChancellorIds.includes('p4'), false)
  assert.deepEqual(view(game).termLimitedChancellorIds, ['p4'])
})

test('private hands stay with their owners and policy peek uses the replenished deck', () => {
  const game = setup()
  game.policies.fascist = 2
  game.deck = policies('fascist', 'liberal', 'fascist', 'liberal')
  game.discards = policies('fascist', 'liberal')
  elect(game, 'p3')
  assert.equal(view(game, 'p2').private.decision.policies.length, 3)
  assert.equal(view(game, 'p3').private.decision, null)
  const foreignTile = view(game, 'p2').private.decision.policies[1].id
  discard(game, 'p2', 1)
  assert.equal(view(game, 'p2').private.decision, null)
  assert.equal(view(game, 'p3').private.decision.policies.length, 2)
  assert.equal(applySecretHitlerAction(game, 'p3', game.decisionId, { type: 'discard', policyId: foreignTile }), 'INVALID_POLICY')
  discard(game, 'p3')
  assert.equal(game.power, 'policy-peek')
  assert.deepEqual(view(game, 'p2').private.decision.policies, ['liberal', 'fascist', 'liberal'])
  assert.deepEqual(view(game, 'p2').private.history.at(-1).policies, ['liberal', 'fascist', 'liberal'])
  assert.equal(view(game, 'p3').private.history.some(({ type }) => type === 'policy-peek'), false)
  assert.equal(view(game).history.some((entry) => 'policies' in entry), false)
  const deck = game.deck.slice()
  act(game, 'p2', 'use-power')
  assert.deepEqual(game.deck, deck)
  assert.equal(game.phase, 'executive-feedback')
  assert.equal(view(game, 'p3').private.decision, null)
  assert.equal(applySecretHitlerAction(game, 'p3', game.decisionId, { type: 'nominate', targetUserId: 'p4' }), 'ACTION_UNAVAILABLE')
  assert.equal(advanceSecretHitlerExecutiveFeedback(game), true)
  assert.equal(view(game, 'p3').private.decision.type, 'nominate')
  assert.equal(advanceSecretHitlerExecutiveFeedback(game), false)
})

test('loyalty reveals only party to the president and forbids investigating the same player again', () => {
  const game = setup(9)
  game.deck = policies(...Array(6).fill('fascist'))
  elect(game, 'p4')
  discard(game, 'p2')
  discard(game, 'p4')
  act(game, 'p2', 'use-power', { targetUserId: 'p0' })
  assert.deepEqual(view(game, 'p2').private.history.at(-1), { id: 3, round: 1, type: 'investigate-loyalty', targetUserId: 'p0', party: 'fascist' })
  assert.equal(view(game).history.find(({ type }) => type === 'power-used').party, undefined)
  assert.equal(game.phase, 'executive-feedback')
  advanceSecretHitlerExecutiveFeedback(game)
  elect(game, 'p5')
  discard(game, 'p3')
  discard(game, 'p5')
  assert.equal(applySecretHitlerAction(game, 'p3', game.decisionId, { type: 'use-power', targetUserId: 'p0' }), 'INVALID_TARGET')
})

test('the seat clockwise from the special election caller can be presidential candidate twice', () => {
  const game = setup(7)
  game.policies.fascist = 2
  game.deck = policies('fascist', 'fascist', 'fascist')
  elect(game, 'p0')
  discard(game, 'p2')
  discard(game, 'p0')
  assert.equal(game.result, null)
  act(game, 'p2', 'use-power', { targetUserId: 'p3' })
  assert.equal(game.presidentId, 'p2')
  advanceSecretHitlerExecutiveFeedback(game)
  assert.equal(game.presidentId, 'p3')
  elect(game, 'p4', 0)
  assert.equal(game.presidentId, 'p3')
  assert.equal(game.specialElectionCallerId, null)
})

test('a refused veto preserves the same hand and a third tracker advance on an accepted veto top-decks immediately', () => {
  const game = setup()
  game.policies.fascist = 5
  game.electionTracker = 2
  game.deck = policies('liberal', 'liberal', 'liberal', 'fascist')
  elect(game, 'p3')
  assert.equal(game.electionTracker, 2)
  discard(game, 'p2')
  const hand = view(game, 'p3').private.decision.policies
  act(game, 'p3', 'request-veto')
  assert.deepEqual(view(game, 'p3').private.pendingVetoHand, hand)
  assert.equal(view(game, 'p2').private.pendingVetoHand, null)
  act(game, 'p2', 'respond-to-veto', { accept: false })
  assert.deepEqual(view(game, 'p3').private.decision.policies, hand)
  assert.equal(view(game, 'p3').private.decision.canRequestVeto, false)
  const later = setup()
  later.policies.fascist = 5
  later.electionTracker = 2
  later.deck = policies('liberal', 'liberal', 'fascist', 'fascist')
  elect(later, 'p3')
  discard(later, 'p2')
  act(later, 'p3', 'request-veto')
  act(later, 'p2', 'respond-to-veto', { accept: true })
  assert.deepEqual(later.result, { winner: 'fascist', reason: 'policy-track' })
  assert.equal(later.lastGovernment, null)
  assert.equal(later.electionTracker, 0)
  assert.equal(later.history.find(({ type }) => type === 'policy').source, 'chaos')
})

test('chaos skips executive powers while advancing the Hitler-election threshold', () => {
  const game = setup(8)
  game.policies.fascist = 2
  game.electionTracker = 2
  game.deck = policies('fascist', 'liberal', 'fascist')
  elect(game, 'p4', 0)
  assert.equal(game.policies.fascist, 3)
  assert.equal(game.power, null)
  assert.equal(game.lastGovernment, null)
  const deckCount = game.deck.length
  act(game, game.presidentId, 'nominate', { targetUserId: 'p0' })
  for (const { userId } of game.seats.slice(0, -1)) act(game, userId, 'vote', { vote: 'ja' })
  assert.equal(applySecretHitlerAction(game, game.seats.at(-1).userId, game.decisionId, { type: 'vote', vote: 'ja' }), undefined)
  assert.equal(view(game).history.at(-1).hitlerCheck, null)
  assert.equal(view(game).result, null)
  assert.equal(view(game).revealedRoles, undefined)
  assert.equal(advanceSecretHitlerRoundFeedback(game), true)
  assert.equal(game.deck.length, deckCount)
  assert.deepEqual(game.result, { winner: 'fascist', reason: 'hitler-elected', targetUserId: 'p0' })
  assert.equal(game.history.findLast(({ type }) => type === 'election').hitlerCheck, 'hitler')
})

test('the Chancellor enacts the selected tile and public history preserves safe animation cues', () => {
  const game = setup()
  game.policies.fascist = 3
  game.deck = policies('liberal', 'fascist', 'liberal', 'fascist')
  elect(game, 'p3')
  assert.equal(view(game).history.find(({ type }) => type === 'election').hitlerCheck, 'not-hitler')
  assert.equal(applySecretHitlerAction(game, 'p2', game.decisionId, { type: 'enact', policyId: view(game, 'p2').private.decision.policies[0].id }), 'ACTION_UNAVAILABLE')
  discard(game, 'p2')
  const choice = view(game, 'p3').private.decision
  assert.equal(choice.type, 'enact')
  const liberal = choice.policies.find(({ party }) => party === 'liberal')
  act(game, 'p3', 'enact', { policyId: liberal.id })
  const history = view(game).history
  assert.deepEqual(history.slice(-5).map(({ type }) => type), ['policy-deal', 'policy-handoff', 'policy', 'deck-replenished', 'nomination'])
  assert.deepEqual(history.map(({ id }) => id), history.map((_, index) => index + 1))
  assert.deepEqual(history.filter(({ type }) => type === 'policy').map(({ party, slot }) => ({ party, slot })), [{ party: 'liberal', slot: 1 }])
  assert.equal(history.filter(({ type }) => type === 'ballot-cast').some((entry) => 'vote' in entry), false)
})

test('liberals win through their fifth policy or Hitler’s execution', () => {
  const policyWin = setup()
  policyWin.policies.liberal = 4
  elect(policyWin, 'p3')
  discard(policyWin, 'p2')
  discard(policyWin, 'p3')
  assert.deepEqual(policyWin.result, { winner: 'liberal', reason: 'policy-track' })

  const execution = setup()
  execution.policies.fascist = 3
  execution.deck = policies('fascist', 'fascist', 'fascist')
  elect(execution, 'p3')
  discard(execution, 'p2')
  discard(execution, 'p3')
  assert.equal(execution.power, 'execution')
  act(execution, 'p2', 'use-power', { targetUserId: 'p0' })
  assert.equal(execution.phase, 'executive-feedback')
  assert.equal(execution.seats[0].alive, false)
  assert.equal(view(execution).revealedRoles, undefined)
  advanceSecretHitlerExecutiveFeedback(execution)
  assert.deepEqual(execution.result, { winner: 'liberal', reason: 'hitler-executed', targetUserId: 'p0' })
  assert.deepEqual(view(execution).revealedRoles, execution.seats.map(({ userId, role }) => ({ userId, role })))
  assert.equal(view(execution).private, null)
  assert.equal(view(execution, 'p0').private.decision, null)
})
