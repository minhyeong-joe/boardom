import { randomInt, randomUUID } from 'node:crypto'
import {
  SECRET_HITLER_FASCIST_TRACKS, SECRET_HITLER_STARTING_POLICIES, secretHitlerBoardForPlayerCount, secretHitlerRoleCounts,
} from '../../../shared/secret-hitler-game.mjs'
import { SECRET_HITLER_PLAYER_COUNTS } from '../../../shared/secret-hitler-room.mjs'

function shuffle(cards, pickIndex) {
  for (let index = cards.length - 1; index > 0; index--) {
    const other = pickIndex(index + 1)
    const card = cards[index]
    cards[index] = cards[other]
    cards[other] = card
  }
  return cards
}

export function createSecretHitlerGame({ roomId, players, firstPresidentId, pickIndex = randomInt }) {
  const count = players.length
  if (!SECRET_HITLER_PLAYER_COUNTS.includes(count) || new Set(players.map(({ userId }) => userId)).size !== count) {
    throw new RangeError('Invalid Secret Hitler roster')
  }
  const { liberal, fascist } = secretHitlerRoleCounts(count)
  const roles = shuffle(['hitler', ...Array(fascist).fill('fascist'), ...Array(liberal).fill('liberal')], pickIndex)
  const board = secretHitlerBoardForPlayerCount(count)
  const seats = players.map(({ userId, displayName, avatarId, isBot }, index) => ({
    userId, displayName, avatarId, role: roles[index], alive: true, ...(isBot && { isBot: true }),
  }))
  const president = seats.find(({ userId }) => userId === firstPresidentId) ?? seats[pickIndex(count)]
  const deck = shuffle([
    ...Array(SECRET_HITLER_STARTING_POLICIES.liberal).fill('liberal'),
    ...Array(SECRET_HITLER_STARTING_POLICIES.fascist).fill('fascist'),
  ].map((party) => ({ party })), pickIndex)

  return {
    roomId, matchId: randomUUID(), revision: 0, decisionId: 1, round: 1, phase: 'nomination',
    seats, board, firstPresidentId: president.userId, presidentId: president.userId, chancellorId: null,
    specialElectionCallerId: null, lastGovernment: null, electionTracker: 0, votes: new Map(),
    policies: { liberal: 0, fascist: 0 }, deck, discards: [], hand: [], vetoRequested: false,
    power: null, executiveFeedback: null, roundFeedback: null, investigated: new Set(), result: null, pickIndex,
    history: [{ id: 1, type: 'nomination', round: 1, presidentId: president.userId, special: false }],
    privateHistory: new Map(seats.map(({ userId }) => [userId, []])),
  }
}

const livingSeats = (game) => game.seats.filter(({ alive }) => alive)
export const partyOf = ({ role }) => role === 'liberal' ? 'liberal' : 'fascist'

function nominationOptions(game) {
  const living = livingSeats(game)
  const termLimitedChancellorIds = living.filter(({ userId }) => userId === game.lastGovernment?.chancellorId ||
    (living.length > 5 && userId === game.lastGovernment?.presidentId)).map(({ userId }) => userId)
  const eligibleChancellorIds = game.phase === 'nomination'
    ? living.map(({ userId }) => userId).filter((userId) => userId !== game.presidentId && !termLimitedChancellorIds.includes(userId))
    : []
  return { eligibleChancellorIds, termLimitedChancellorIds }
}

function powerTargets(game) {
  return livingSeats(game).filter(({ userId }) => userId !== game.presidentId &&
    (game.power !== 'investigate-loyalty' || !game.investigated.has(userId))).map(({ userId }) => userId)
}

function phase(game, next) {
  game.phase = next
  game.decisionId++
}

function pauseRound(game, event, resume, result = null) {
  game.roundFeedback = { event, resume, result }
  phase(game, 'round-feedback')
}

function nextClockwiseSeat(game, anchor, eligible) {
  const index = game.seats.findIndex(({ userId }) => userId === anchor)
  return [...game.seats.slice(index + 1), ...game.seats.slice(0, index + 1)].find(eligible)
}

export function advanceSecretHitlerRoundFeedback(game) {
  if (game.phase !== 'round-feedback') return false
  const { resume, result } = game.roundFeedback
  game.roundFeedback = null
  if (result) finish(game, result.winner, result.reason, result.targetUserId)
  else resume()
  game.revision++
  return true
}

function record(game, entry) {
  game.history.push({ id: game.history.length + 1, round: game.round, ...entry })
}

function recordPrivate(game, userId, entry) {
  const history = game.privateHistory.get(userId)
  history.push({ id: history.length + 1, round: game.round, ...entry })
}

function nextNomination(game, specialPresidentId) {
  const anchor = game.specialElectionCallerId ?? game.presidentId
  if (specialPresidentId) {
    game.specialElectionCallerId = game.presidentId
    game.presidentId = specialPresidentId
  } else {
    game.presidentId = nextClockwiseSeat(game, anchor, ({ alive }) => alive).userId
    game.specialElectionCallerId = null
  }
  game.round++
  game.chancellorId = null
  game.votes.clear()
  game.vetoRequested = false
  game.power = null
  phase(game, 'nomination')
  record(game, { type: 'nomination', presidentId: game.presidentId, special: Boolean(specialPresidentId) })
}

function replenishDeck(game) {
  if (game.deck.length >= 3) return
  game.deck = shuffle([...game.deck, ...game.discards], game.pickIndex)
  game.discards = []
  record(game, { type: 'deck-replenished', deckCount: game.deck.length })
}

function finish(game, winner, reason, targetUserId) {
  game.result = { winner, reason, ...(targetUserId && { targetUserId }) }
  game.power = null
  game.executiveFeedback = null
  game.roundFeedback = null
  game.discards.push(...game.hand.splice(0))
  game.votes.clear()
  phase(game, 'game-over')
  record(game, { type: 'end', ...game.result })
}

export function stopSecretHitlerGame(game, reason) {
  if (game.result) return
  finish(game, null, reason)
  game.revision++
}

function enact(game, policy, source) {
  game.policies[policy.party]++
  game.electionTracker = 0
  record(game, { type: 'policy', party: policy.party, slot: game.policies[policy.party], source })
  replenishDeck(game)
  const { liberal, fascist } = game.policies
  if (liberal === 5 || fascist === 6) {
    return pauseRound(game, 'policy', null, { winner: policy.party, reason: 'policy-track' })
  }

  const effect = source === 'government' && policy.party === 'fascist' && SECRET_HITLER_FASCIST_TRACKS[game.board][fascist - 1]
  pauseRound(game, 'policy', () => {
    if (!effect || effect === 'none') return nextNomination(game)
    const power = effect === 'execution-and-veto' ? 'execution' : effect
    game.power = power
    phase(game, 'executive-action')
    record(game, { type: 'power-earned', power, presidentId: game.presidentId })
    if (power === 'policy-peek') {
      recordPrivate(game, game.presidentId, { type: 'policy-peek', policies: game.deck.slice(0, 3).map(({ party }) => party) })
    }
  })
}

function advanceTracker(game, source) {
  game.electionTracker++
  record(game, { type: 'tracker', value: game.electionTracker, source })
  if (game.electionTracker < 3) {
    replenishDeck(game)
    return nextNomination(game)
  }
  game.lastGovernment = null
  if (!game.deck.length) replenishDeck(game)
  enact(game, game.deck.shift(), 'chaos')
}

function resolveElection(game, living) {
  const ballots = living.map(({ userId }) => ({ userId, vote: game.votes.get(userId) }))
  const elected = ballots.filter(({ vote }) => vote === 'ja').length > living.length / 2
  const government = { presidentId: game.presidentId, chancellorId: game.chancellorId }
  const checkHitler = elected && game.policies.fascist >= 3
  const isHitler = checkHitler && living.some(({ userId, role }) => userId === game.chancellorId && role === 'hitler')
  const hitlerCheck = checkHitler ? (isHitler ? 'hitler' : 'not-hitler') : null
  record(game, { type: 'election', ...government, elected, ballots, hitlerCheck })
  game.votes.clear()
  if (elected) game.lastGovernment = government
  if (isHitler) {
    return pauseRound(game, 'election', null, { winner: 'fascist', reason: 'hitler-elected', targetUserId: game.chancellorId })
  }
  pauseRound(game, 'election', () => {
    if (!elected) return advanceTracker(game, 'rejected')
    game.hand = game.deck.splice(0, 3)
    record(game, { type: 'policy-deal', presidentId: game.presidentId })
    recordPrivate(game, game.presidentId, { type: 'policy-hand', policies: game.hand.map(({ party }) => party) })
    phase(game, 'president-discard')
  })
}

function choosePolicy(game, userId, policyId, selectingEnactedPolicy) {
  const index = handView(game).findIndex(({ id }) => id === policyId)
  if (index === -1) return 'INVALID_POLICY'
  const discardIndex = selectingEnactedPolicy ? 1 - index : index
  const [discard] = game.hand.splice(discardIndex, 1)
  game.discards.push(discard)
  recordPrivate(game, userId, { type: 'policy-discard', party: discard.party })
  if (game.phase === 'president-discard') {
    record(game, { type: 'policy-handoff', presidentId: game.presidentId, chancellorId: game.chancellorId })
    pauseRound(game, 'policy-handoff', () => {
      recordPrivate(game, game.chancellorId, { type: 'policy-hand', policies: game.hand.map(({ party }) => party) })
      phase(game, 'chancellor-discard')
    })
  } else {
    enact(game, game.hand.pop(), 'government')
  }
}

function resolvePower(game, targetUserId) {
  const { power, presidentId } = game
  if (power === 'policy-peek' ? targetUserId !== undefined : !powerTargets(game).includes(targetUserId)) return 'INVALID_TARGET'
  record(game, { type: 'power-used', power, presidentId, ...(power !== 'policy-peek' && { targetUserId }) })

  if (power === 'investigate-loyalty') {
    const target = game.seats.find(({ userId }) => userId === targetUserId)
    game.investigated.add(targetUserId)
    recordPrivate(game, presidentId, { type: power, targetUserId, party: partyOf(target) })
  }
  let result = null
  if (power === 'execution') {
    const target = game.seats.find(({ userId }) => userId === targetUserId)
    target.alive = false
    if (target.role === 'hitler') result = { winner: 'liberal', reason: 'hitler-executed', targetUserId }
  }
  game.executiveFeedback = { specialPresidentId: power === 'special-election' ? targetUserId : undefined, result }
  phase(game, 'executive-feedback')
}

export function advanceSecretHitlerExecutiveFeedback(game) {
  if (game.phase !== 'executive-feedback') return false
  const { specialPresidentId, result } = game.executiveFeedback
  game.executiveFeedback = null
  if (result) finish(game, result.winner, result.reason, result.targetUserId)
  else nextNomination(game, specialPresidentId)
  game.revision++
  return true
}

function activeDecision(game, userId) {
  switch (game.phase) {
    case 'nomination':
      if (userId === game.presidentId) return { type: 'nominate', targetUserIds: nominationOptions(game).eligibleChancellorIds }
      break
    case 'election':
      if (!game.votes.has(userId)) return { type: 'vote' }
      break
    case 'president-discard':
      if (userId === game.presidentId) return { type: 'discard', policies: handView(game) }
      break
    case 'chancellor-discard':
      if (userId === game.chancellorId) {
        return { type: 'enact', policies: handView(game), canRequestVeto: game.policies.fascist >= 5 && !game.vetoRequested }
      }
      break
    case 'veto-response':
      if (userId === game.presidentId) return { type: 'respond-to-veto' }
      break
    case 'executive-action':
      if (userId === game.presidentId) {
        if (game.power === 'policy-peek') {
          return { type: 'use-power', power: 'policy-peek', policies: game.privateHistory.get(userId).at(-1).policies }
        }
        return { type: 'use-power', power: game.power, targetUserIds: powerTargets(game) }
      }
      break
  }
  return null
}

export function applySecretHitlerAction(game, userId, decisionId, action) {
  const seat = game.seats.find((player) => player.userId === userId)
  if (!seat?.alive) return 'NOT_A_LIVING_PLAYER'
  if (game.result || decisionId !== game.decisionId) return 'STALE_DECISION'
  if (!action || typeof action !== 'object' || Array.isArray(action)) return 'INVALID_PAYLOAD'
  const decision = activeDecision(game, userId)
  const legacyDiscard = decision?.type === 'enact' && action.type === 'discard'
  if (!decision || (action.type !== decision.type && !legacyDiscard && !(action.type === 'request-veto' && decision.canRequestVeto))) {
    return 'ACTION_UNAVAILABLE'
  }

  switch (action.type) {
    case 'nominate':
      if (!decision.targetUserIds.includes(action.targetUserId)) return 'INVALID_TARGET'
      game.chancellorId = action.targetUserId
      record(game, { type: 'candidate', chancellorId: game.chancellorId })
      phase(game, 'election')
      break
    case 'vote': {
      if (action.vote !== 'ja' && action.vote !== 'nein') return 'INVALID_PAYLOAD'
      game.votes.set(userId, action.vote)
      record(game, { type: 'ballot-cast', userId })
      const living = livingSeats(game)
      if (game.votes.size === living.length) resolveElection(game, living)
      break
    }
    case 'discard':
    case 'enact': {
      const error = choosePolicy(game, userId, action.policyId, action.type === 'enact')
      if (error) return error
      break
    }
    case 'request-veto':
      game.vetoRequested = true
      record(game, { type: 'veto-request' })
      pauseRound(game, 'veto-request', () => phase(game, 'veto-response'))
      break
    case 'respond-to-veto':
      if (typeof action.accept !== 'boolean') return 'INVALID_PAYLOAD'
      record(game, { type: 'veto-response', accepted: action.accept })
      if (action.accept) game.discards.push(...game.hand.splice(0))
      pauseRound(game, 'veto-response', () => {
        if (action.accept) advanceTracker(game, 'veto')
        else phase(game, 'chancellor-discard')
      })
      break
    case 'use-power': {
      const error = resolvePower(game, action.targetUserId)
      if (error) return error
      break
    }
  }
  game.revision++
}

export function secretHitlerClockOwners(game) {
  if (game.phase === 'election') return livingSeats(game).filter(({ userId }) => !game.votes.has(userId)).map(({ userId }) => userId)
  return [game.phase === 'chancellor-discard' ? game.chancellorId : game.presidentId]
}

export function applySecretHitlerTimeout(game) {
  const decisionId = game.decisionId
  if (game.phase === 'election') {
    for (const userId of secretHitlerClockOwners(game)) {
      applySecretHitlerAction(game, userId, decisionId, { type: 'vote', vote: 'ja' })
    }
    return
  }

  const [userId] = secretHitlerClockOwners(game)
  const decision = activeDecision(game, userId)
  const firstTarget = (ids) => nextClockwiseSeat(game, userId, (seat) => ids.includes(seat.userId))?.userId
  let action
  switch (decision?.type) {
    case 'nominate':
      action = { type: 'nominate', targetUserId: firstTarget(decision.targetUserIds) }
      break
    case 'discard':
    case 'enact':
      action = { type: decision.type, policyId: decision.policies[0].id }
      break
    case 'respond-to-veto':
      action = { type: decision.type, accept: false }
      break
    case 'use-power':
      action = decision.power === 'policy-peek' ? { type: decision.type }
        : { type: decision.type, targetUserId: firstTarget(decision.targetUserIds) }
      break
    default:
      return
  }
  return applySecretHitlerAction(game, userId, decisionId, action)
}

// Assign IDs by hand position so a tile ID cannot disclose its party or link two private hands.
function handView(game) {
  const office = game.phase === 'president-discard' ? 'president' : 'chancellor'
  return game.hand.map(({ party }, index) => ({ id: `${game.round}-${office}-${index}`, party }))
}

export function secretHitlerGameView(game, userId, { revealRoles = false } = {}) {
  if (!game) return null
  const seat = game.seats.find((player) => player.userId === userId)
  const canSeeRoles = game.result || revealRoles || seat?.alive === false
  const knownRoles = seat ? game.seats.filter((other) => other !== seat && other.role !== 'liberal' &&
    (seat.role === 'fascist' || (seat.role === 'hitler' && game.board === '5-6'))) : []
  const history = game.roundFeedback?.result?.reason === 'hitler-elected'
    ? [...game.history.slice(0, -1), { ...game.history.at(-1), hitlerCheck: null }]
    : game.history

  return {
    roomId: game.roomId, matchId: game.matchId, revision: game.revision, decisionId: game.decisionId,
    phase: game.phase, round: game.round, board: game.board,
    ...(game.timer && { timer: { endsAt: game.timer.endsAt, durationMs: game.timer.durationMs,
      remainingMs: Math.max(0, game.timer.endsAt - Date.now()) } }),
    seats: game.seats.map(({ userId, displayName, avatarId, alive, isBot }) => ({ userId, displayName, avatarId, alive, ...(isBot && { isBot }) })),
    presidentId: game.presidentId, chancellorId: game.chancellorId,
    specialElectionCallerId: game.specialElectionCallerId, lastGovernment: game.lastGovernment,
    ...nominationOptions(game),
    electionTracker: game.electionTracker, policies: { ...game.policies }, vetoUnlocked: game.policies.fascist >= 5,
    votedUserIds: [...game.votes.keys()], deckCount: game.deck.length, discardCount: game.discards.length,
    handCount: game.hand.length, power: game.power, result: game.result, history,
    ...(canSeeRoles && { revealedRoles: game.seats.map(({ userId, role }) => ({ userId, role })) }),
    canRequestEndEarly: Boolean(!game.result && !game.executiveFeedback && !game.roundFeedback && seat?.alive),
    private: seat ? {
      role: seat.role, party: partyOf(seat),
      knownRoles: knownRoles.map(({ userId, role }) => ({ userId, role })),
      vote: game.votes.get(userId) ?? null,
      pendingVetoHand: game.phase === 'veto-response' && userId === game.chancellorId ? handView(game) : null,
      decision: seat.alive ? activeDecision(game, userId) : null,
      history: game.privateHistory.get(userId),
    } : null,
  }
}
