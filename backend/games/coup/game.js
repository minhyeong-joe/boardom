import { COUP_ACTIONS, COUP_FEEDBACK_MS, COUP_ROLES, COUP_TIME_SECONDS } from '../../../shared/coup-game.mjs'
import { COUP_PLAYER_COUNTS } from '../../../shared/coup-room.mjs'

const living = (game) => game.seats.filter((seat) => !seat.placement)
const seatFor = (game, userId) => game.seats.find((seat) => seat.userId === userId)
const activeSlots = (seat) => seat.hand.flatMap((card, slot) => card.revealed ? [] : [slot])
const holdsRole = (seat, role) => seat.hand.some((card) => !card.revealed && card.role === role)

function shuffle(cards, pickIndex) {
  for (let index = cards.length - 1; index > 0; index--) {
    const other = pickIndex(index + 1)
    const card = cards[index]
    cards[index] = cards[other]
    cards[other] = card
  }
}

export function createCoupGame({ roomId, matchId, players, firstPlayerId, pace, now, pickIndex, feedbackMs = COUP_FEEDBACK_MS }) {
  const count = players.length
  if (!COUP_PLAYER_COUNTS.includes(count) || new Set(players.map(({ userId }) => userId)).size !== count ||
      !players.some(({ userId }) => userId === firstPlayerId) || !Object.hasOwn(COUP_TIME_SECONDS, pace)) {
    throw new RangeError('Invalid Coup setup')
  }
  const court = COUP_ROLES.flatMap((role) => Array.from({ length: 3 }, () => ({ role, revealed: false })))
  shuffle(court, pickIndex)
  const seats = players.map(({ userId, displayName, avatarId, isBot }) => ({
    userId, displayName, avatarId, ...(isBot && { isBot: true }),
    coins: count === 2 && userId === firstPlayerId ? 1 : 2,
    hand: [court.pop(), court.pop()],
    stats: { challenged: 0, bluffs: 0, successfulBluffs: 0, caughtBluffs: 0, challenges: 0, successfulChallenges: 0 },
  }))
  const game = {
    roomId, matchId, seats, court, pickIndex, firstPlayerId, pace, feedbackMs,
    turn: 1, turnOwnerId: firstPlayerId, revision: 0, decisionId: 0,
    pending: null, decision: null, history: [], result: null,
  }
  openDecision(game, now, { phase: 'turn', userId: firstPlayerId }, 'turn')
  return game
}

function record(game, event) {
  const id = game.history.length + 1
  game.history.push({ id, turn: game.turn, ...event })
  return id
}

function pause(game, now, kind, next, eventId = game.history.at(-1)?.id) {
  if (!game.feedbackMs) return resumeFeedback(game, now, next)
  game.decision = { phase: 'feedback', kind, next, eventId, id: ++game.decisionId, endsAt: now + game.feedbackMs }
}

function resumeFeedback(game, now, next) {
  switch (next.step) {
    case 'response': return openResponse(game, now, next.phase)
    case 'block': return offerBlock(game, now)
    case 'resolve': return resolveAction(game, now)
    case 'exchange': return openDecision(game, now, { phase: 'exchange', userId: next.userId, draws: next.draws }, 'private')
    case 'proof': return openDecision(game, now, { phase: 'proof', userId: next.userId }, 'private')
    case 'loss': return beginLoss(game, now, next.userId, next.continuation, next.reason)
    case 'after-loss': return finishLoss(game, now, next.continuation)
    case 'complete-loss': return completeLoss(game, now, next.continuation)
    case 'advance': return advance(game, now, next.outcome)
  }
}

export function advanceCoupFeedback(game, decisionId, now) {
  const decision = game.decision
  if (decision?.phase !== 'feedback' || decision.id !== decisionId || now < decision.endsAt) return false
  resumeFeedback(game, now, decision.next)
  game.revision++
  return true
}

function openDecision(game, now, decision, clockKind) {
  const durationMs = COUP_TIME_SECONDS[game.pace][clockKind] * 1000
  game.decision = { ...decision, id: ++game.decisionId, endsAt: now + durationMs, durationMs, expired: false }
}

function targetIds(game, action) {
  return living(game).filter((seat) => seat.userId !== game.turnOwnerId && (action !== 'steal' || seat.coins > 0))
    .map(({ userId }) => userId)
}

function availableActions(game) {
  const actor = seatFor(game, game.turnOwnerId)
  return Object.entries(COUP_ACTIONS).flatMap(([action, { cost = 0, targeted }]) => {
    if ((actor.coins >= 10 && action !== 'coup') || actor.coins < cost) return []
    if (!targeted) return [{ action }]
    const targets = targetIds(game, action)
    return targets.length ? [{ action, targetIds: targets }] : []
  })
}

function responderIds(game) {
  const { phase } = game.decision
  const { actorId, targetId, block } = game.pending
  if (phase === 'block' && targetId) return seatFor(game, targetId).placement ? [] : [targetId]
  const excluded = phase === 'block-challenge' ? block.userId : actorId
  return living(game).flatMap(({ userId }) => userId === excluded ? [] : [userId])
}

function remainingResponders(game) {
  return responderIds(game).filter((userId) => !game.decision.passed.has(userId))
}

export function coupClockOwners(game) {
  const decision = game.decision
  if (!decision || decision.expired || decision.phase === 'feedback') return []
  return decision.passed ? remainingResponders(game) : [decision.userId]
}

function openResponse(game, now, phase) {
  openDecision(game, now, { phase, passed: new Set() }, 'response')
}

function finish(game, reason) {
  const survivors = living(game)
  const winner = reason === 'last-survivor' ? survivors[0] : undefined
  if (winner) winner.placement = 1
  game.decision = null
  game.result = {
    reason, winnerId: winner?.userId ?? null,
    standings: game.seats.filter(({ placement }) => placement).map(({ userId, placement, eliminationReason }) => ({
      userId, placement, ...(eliminationReason && { reason: eliminationReason }),
    })).sort((left, right) => left.placement - right.placement),
    players: game.seats.map(({ userId, coins, hand, stats }) => ({
      userId, coins, influence: hand.map(({ role, revealed }) => ({ kind: revealed ? 'revealed' : 'active', role })),
      stats: { ...stats },
    })),
  }
  record(game, { type: 'finished', reason, winnerId: game.result.winnerId })
}

function returnDraws(game) {
  const draws = game.decision?.draws ?? game.decision?.next?.draws
  if (draws?.length) {
    game.court.push(...draws)
    shuffle(game.court, game.pickIndex)
  }
}

function clearPending(game, outcome) {
  if (!game.pending) return
  const { action, actorId, targetId } = game.pending
  returnDraws(game)
  if (action === 'steal' && seatFor(game, targetId).placement) seatFor(game, targetId).coins = 0
  record(game, { type: 'action-ended', action, actorId, targetId, outcome })
  game.pending = null
}

function advance(game, now, outcome) {
  clearPending(game, outcome)
  if (living(game).length <= 1) return finish(game, 'last-survivor')
  const index = game.seats.findIndex(({ userId }) => userId === game.turnOwnerId)
  const next = [...game.seats.slice(index + 1), ...game.seats.slice(0, index)].find((seat) => !seat.placement)
  game.turnOwnerId = next.userId
  game.turn++
  openDecision(game, now, { phase: 'turn', userId: next.userId }, 'turn')
}

function changeCoins(game, seat, amount, fromUserId) {
  if (!amount) return
  seat.coins += amount
  return record(game, { type: 'coins', userId: seat.userId, amount, ...(fromUserId && { fromUserId }) })
}

function eliminate(game, seat, reason) {
  seat.placement = living(game).length
  seat.eliminationReason = reason
  // An in-flight Steal can collect before the eliminated target's coins go back.
  if (reason === 'departure' || game.pending?.action !== 'steal' || game.pending.targetId !== seat.userId) {
    seat.coins = 0
  }
  record(game, { type: 'eliminated', userId: seat.userId, placement: seat.placement, reason })
}

function reveal(game, seat, slot, reason) {
  const card = seat.hand[slot]
  card.revealed = true
  return record(game, { type: 'revealed', userId: seat.userId, slot, role: card.role, reason })
}

function resolveAction(game, now) {
  const { action, actorId, targetId } = game.pending
  const actor = seatFor(game, actorId)
  const target = seatFor(game, targetId)
  if (COUP_ACTIONS[action].gain) {
    changeCoins(game, actor, COUP_ACTIONS[action].gain)
    return pause(game, now, 'effect', { step: 'advance', outcome: 'resolved' })
  }
  if (action === 'steal') {
    const amount = Math.min(target.coins, 2)
    changeCoins(game, target, -amount)
    changeCoins(game, actor, amount, targetId)
    return amount ? pause(game, now, 'effect', { step: 'advance', outcome: 'resolved' }) : advance(game, now, 'no-target')
  }
  if (action === 'coup' || action === 'assassinate') {
    if (target.placement) return advance(game, now, 'no-target')
    const slots = activeSlots(target)
    if (slots.length === 1) return resolveInfluenceLoss(game, now, target, slots[0], action, 'resolve')
    return openDecision(game, now, { phase: 'influence-loss', userId: targetId, continuation: 'resolve', reason: action }, 'private')
  }
  if (action === 'exchange' && living(game).length > 1) {
    const draws = [game.court.pop(), game.court.pop()]
    record(game, { type: 'exchange-drawn', userId: actorId })
    return pause(game, now, 'effect', { step: 'exchange', userId: actorId, draws })
  }
  advance(game, now, 'resolved')
}

function offerBlock(game, now) {
  const { action, targetId } = game.pending
  if (COUP_ACTIONS[action].blocks && living(game).length > 1 && (!targetId || !seatFor(game, targetId).placement)) {
    return openResponse(game, now, 'block')
  }
  resolveAction(game, now)
}

function declare(game, now, { action, targetId }) {
  if (typeof action !== 'string' || !Object.hasOwn(COUP_ACTIONS, action)) return 'INVALID_ACTION'
  const actor = seatFor(game, game.turnOwnerId)
  const { cost = 0, targeted, role } = COUP_ACTIONS[action]
  if (actor.coins >= 10 && action !== 'coup') return 'COUP_REQUIRED'
  if (actor.coins < cost) return 'INSUFFICIENT_COINS'
  if (targeted ? !targetIds(game, action).includes(targetId) : targetId !== undefined) return 'INVALID_TARGET'
  game.pending = { action, actorId: actor.userId, targetId, role }
  if (role && !holdsRole(actor, role)) actor.stats.bluffs++
  const eventId = record(game, { type: 'declared', ...game.pending })
  changeCoins(game, actor, -cost)
  const next = role ? { step: 'response', phase: 'action-challenge' }
    : { step: action === 'foreign-aid' ? 'block' : 'resolve' }
  pause(game, now, 'declaration', next, eventId)
}

function closeResponse(game, now) {
  const { phase } = game.decision
  if (phase !== 'block') {
    const { actorId, role, block } = game.pending
    const claimant = seatFor(game, phase === 'block-challenge' ? block.userId : actorId)
    const claimedRole = phase === 'block-challenge' ? block.role : role
    if (!holdsRole(claimant, claimedRole)) claimant.stats.successfulBluffs++
  }
  switch (game.decision.phase) {
    case 'action-challenge': return offerBlock(game, now)
    case 'block': return resolveAction(game, now)
    case 'block-challenge': return pause(game, now, 'effect', { step: 'advance', outcome: 'blocked' })
  }
}

function respond(game, now, userId, choice) {
  const { phase, passed } = game.decision
  if (!responderIds(game).includes(userId)) return 'NOT_ELIGIBLE'
  if (passed.has(userId)) return 'ALREADY_PASSED'
  if (choice.type === 'pass') {
    passed.add(userId)
    if (!remainingResponders(game).length) closeResponse(game, now)
    return
  }
  if (phase === 'block') {
    const { blocks } = COUP_ACTIONS[game.pending.action]
    if (choice.type !== 'block' || !blocks.includes(choice.role)) return 'INVALID_BLOCK'
    game.pending.block = { userId, role: choice.role }
    const blocker = seatFor(game, userId)
    if (!holdsRole(blocker, choice.role)) blocker.stats.bluffs++
    record(game, { type: 'blocked', userId, role: choice.role })
    return pause(game, now, 'block', { step: 'response', phase: 'block-challenge' })
  }
  if (choice.type !== 'challenge') return 'INVALID_ACTION'
  const { actorId, role, block } = game.pending
  const claim = phase === 'block-challenge' ? 'block' : 'action'
  const claimant = claim === 'block' ? block : { userId: actorId, role }
  seatFor(game, userId).stats.challenges++
  seatFor(game, claimant.userId).stats.challenged++
  game.pending.challenge = { claim, challengerId: userId, claimantId: claimant.userId, role: claimant.role }
  record(game, { type: 'challenged', ...game.pending.challenge })
  pause(game, now, 'challenge', { step: 'proof', userId: claimant.userId })
}

function finishLoss(game, now, continuation) {
  const { proof } = game.pending
  if (proof) {
    delete game.pending.proof
    const claimant = seatFor(game, proof.userId)
    if (!claimant.placement) {
      game.court.push(claimant.hand[proof.slot])
      shuffle(game.court, game.pickIndex)
      claimant.hand[proof.slot] = game.court.pop()
      const eventId = record(game, { type: 'proof-replaced', userId: proof.userId, slot: proof.slot })
      return pause(game, now, 'effect', { step: 'complete-loss', continuation }, eventId)
    }
  }
  return completeLoss(game, now, continuation)
}

function completeLoss(game, now, continuation) {
  delete game.pending.challenge
  switch (continuation) {
    case 'action-proven': return offerBlock(game, now)
    case 'action-conceded': return advance(game, now, 'challenged')
    case 'block-proven': return advance(game, now, 'blocked')
    case 'block-conceded': return resolveAction(game, now)
    case 'resolve': return advance(game, now, 'resolved')
    case 'cancelled': return advance(game, now, 'cancelled')
  }
}

function answerChallenge(game, now, seat, choice) {
  const { claim, challengerId, role } = game.pending.challenge
  const proving = choice.type === 'prove'
  if (!proving && choice.type !== 'concede') return 'INVALID_ACTION'
  const challenger = seatFor(game, challengerId)
  let eventId
  if (proving) {
    if (!activeSlots(seat).includes(choice.slot) || seat.hand[choice.slot].role !== role) return 'INVALID_PROOF'
    eventId = record(game, { type: 'proved', userId: seat.userId, role, challengerId })
    game.pending.proof = { userId: seat.userId, slot: choice.slot, role, eventId }
  } else {
    if (!holdsRole(seat, role)) seat.stats.caughtBluffs++
    challenger.stats.successfulChallenges++
    eventId = record(game, { type: 'conceded', userId: seat.userId, role, challengerId })
    if (claim === 'action' && game.pending.action === 'assassinate') changeCoins(game, seat, COUP_ACTIONS.assassinate.cost)
  }
  const loser = proving ? challenger : seat
  const continuation = `${claim}-${proving ? 'proven' : 'conceded'}`
  pause(game, now, 'challenge-result', { step: 'loss', userId: loser.userId, continuation, reason: 'challenge' }, eventId)
}

function beginLoss(game, now, userId, continuation, reason) {
  if (seatFor(game, userId).placement) return finishLoss(game, now, continuation)
  openDecision(game, now, { phase: 'influence-loss', userId, continuation, reason }, 'private')
}

function loseInfluence(game, now, seat, { type, slot }) {
  if (type !== 'reveal' || !activeSlots(seat).includes(slot)) return 'INVALID_INFLUENCE'
  const { reason, continuation } = game.decision
  return resolveInfluenceLoss(game, now, seat, slot, reason, continuation)
}

function resolveInfluenceLoss(game, now, seat, slot, reason, continuation) {
  const eventId = reveal(game, seat, slot, reason)
  if (!activeSlots(seat).length) eliminate(game, seat, 'influence')
  pause(game, now, 'effect', { step: 'after-loss', continuation }, eventId)
}

function exchangePool(game, seat) {
  return [
    ...activeSlots(seat).map((slot) => ({ slot, card: seat.hand[slot] })),
    ...game.decision.draws.map((card) => ({ card })),
  ]
}

function exchange(game, now, seat, { type, keep }) {
  const pool = exchangePool(game, seat)
  const slots = activeSlots(seat)
  if (type !== 'finish-exchange' || !Array.isArray(keep) || keep.length !== slots.length) return 'INVALID_EXCHANGE'
  const retained = new Set(keep)
  if (retained.size !== slots.length || [...retained].some((index) => !Number.isInteger(index) || !pool[index])) {
    return 'INVALID_EXCHANGE'
  }
  const replacements = pool.filter(({ slot }, index) => slot === undefined && retained.has(index))
  for (const [index, { slot, card }] of pool.entries()) {
    if (retained.has(index)) continue
    game.court.push(card)
    if (slot !== undefined) seat.hand[slot] = replacements.shift().card
  }
  game.decision.draws = []
  shuffle(game.court, game.pickIndex)
  record(game, { type: 'exchange-returned', userId: seat.userId })
  pause(game, now, 'effect', { step: 'advance', outcome: 'resolved' })
}

export function applyCoupAction(game, userId, decisionId, choice, now) {
  const decision = game.decision
  if (!decision) return 'MATCH_FINISHED'
  if (decision.id !== decisionId) return 'STALE_DECISION'
  if (decision.phase === 'feedback') return 'FEEDBACK_IN_PROGRESS'
  if (decision.expired || now >= decision.endsAt) return 'TIME_EXPIRED'
  const seat = seatFor(game, userId)
  if (!seat || seat.placement || (decision.userId && decision.userId !== userId)) return 'NOT_ELIGIBLE'
  if (!choice || typeof choice !== 'object' || Array.isArray(choice)) return 'INVALID_ACTION'
  const code = applyChoice(game, now, seat, choice)
  if (!code) game.revision++
  return code
}

function applyChoice(game, now, seat, choice) {
  switch (game.decision.phase) {
    case 'turn': return choice.type === 'declare' ? declare(game, now, choice) : 'INVALID_ACTION'
    case 'proof': return answerChallenge(game, now, seat, choice)
    case 'influence-loss': return loseInfluence(game, now, seat, choice)
    case 'exchange': return exchange(game, now, seat, choice)
    default: return respond(game, now, seat.userId, choice)
  }
}

export function lockCoupClock(game, now) {
  const decision = game.decision
  if (!decision || decision.phase === 'feedback' || decision.expired || now < decision.endsAt) return null
  const owners = coupClockOwners(game)
  decision.expired = true
  game.revision++
  return owners
}

export function applyCoupTimeout(game, decisionId, now) {
  const decision = game.decision
  if (decision?.id !== decisionId || !decision.expired) return false
  if (decision.passed) closeResponse(game, now)
  else {
    const seat = seatFor(game, decision.userId)
    let choice
    switch (decision.phase) {
      case 'turn': {
        const targets = targetIds(game, 'coup')
        choice = seat.coins >= 10
          ? { type: 'declare', action: 'coup', targetId: targets[game.pickIndex(targets.length)] }
          : { type: 'declare', action: 'income' }
        break
      }
      case 'proof': choice = { type: 'concede' }; break
      case 'influence-loss': {
        const slots = activeSlots(seat)
        choice = { type: 'reveal', slot: slots[game.pickIndex(slots.length)] }
        break
      }
      case 'exchange': choice = { type: 'finish-exchange', keep: activeSlots(seat).map((_, index) => index) }; break
    }
    applyChoice(game, now, seat, choice)
  }
  game.revision++
  return true
}

export function departCoupGame(game, userId, now) {
  const seat = seatFor(game, userId)
  if (!game.decision || !seat || seat.placement) return false
  // The sole survivor has already won while the final reveal is still on display.
  if (living(game).length === 1) return false
  for (const slot of activeSlots(seat)) reveal(game, seat, slot, 'departure')
  eliminate(game, seat, 'departure')
  const { pending, decision } = game
  const next = decision.phase === 'feedback' ? decision.next : undefined
  if (pending?.proof?.userId === userId) delete pending.proof
  if (next?.step === 'advance') {
    // The effect is committed. Let its feedback finish even if a participant leaves.
    game.revision++
    return true
  }
  if (game.turnOwnerId === userId) {
    if (pending?.proof) pause(game, now, 'effect', { step: 'after-loss', continuation: 'cancelled' })
    else if (next?.step === 'complete-loss') next.continuation = 'cancelled'
    else advance(game, now, 'cancelled')
  } else if (living(game).length === 1) {
    if (next?.step === 'after-loss') finishLoss(game, now, next.continuation)
    else if (next?.step === 'complete-loss') completeLoss(game, now, next.continuation)
    else if (pending?.proof && next?.step === 'loss') pause(game, now, 'effect', { step: 'after-loss', continuation: next.continuation })
    else if (pending?.proof && decision.phase === 'influence-loss') pause(game, now, 'effect', { step: 'after-loss', continuation: decision.continuation })
    else advance(game, now, 'cancelled')
  } else if (pending?.block?.userId === userId) {
    record(game, { type: 'block-withdrawn', userId })
    delete pending.block
    if (decision.phase === 'influence-loss' && decision.userId !== userId) {
      decision.continuation = 'block-conceded'
    } else if ((next?.step === 'loss' || next?.step === 'after-loss' || next?.step === 'complete-loss') &&
      next.continuation === 'block-proven') {
      next.continuation = 'block-conceded'
    } else {
      delete pending.challenge
      pause(game, now, 'effect', { step: 'resolve' })
    }
  } else if (decision.phase === 'influence-loss' && decision.userId === userId) {
    if (decision.continuation === 'resolve') advance(game, now, 'no-target')
    else finishLoss(game, now, decision.continuation)
  } else if (decision.passed && !remainingResponders(game).length) {
    closeResponse(game, now)
  }
  game.revision++
  return true
}

export function stopCoupGame(game) {
  if (!game.decision) return
  clearPending(game, 'cancelled')
  finish(game, 'aborted')
  game.revision++
}

function viewerDecision(game, seat) {
  const { phase } = game.decision
  switch (phase) {
    case 'turn': return { phase, actions: availableActions(game) }
    case 'action-challenge':
    case 'block-challenge': return { phase }
    case 'block': return { phase, roles: [...COUP_ACTIONS[game.pending.action].blocks] }
    case 'proof': return {
      phase, slots: activeSlots(seat).filter((slot) => seat.hand[slot].role === game.pending.challenge.role),
    }
    case 'influence-loss': return { phase, slots: activeSlots(seat), reason: game.decision.reason }
    case 'exchange': return {
      phase, keepCount: activeSlots(seat).length,
      options: exchangePool(game, seat).map(({ card, slot }) => ({ role: card.role, ...(slot !== undefined && { slot }) })),
    }
  }
}

export function coupGameView(game, viewerId, { revealInfluence = false, now = Date.now() } = {}) {
  if (!game) return null
  const { roomId, matchId, revision, decisionId, turn, turnOwnerId, firstPlayerId, pace, decision, pending, result } = game
  const viewer = seatFor(game, viewerId)
  const ownsClock = coupClockOwners(game).includes(viewerId)
  return {
    roomId, matchId, revision, decisionId, turn, turnOwnerId, firstPlayerId, pace,
    phase: decision?.phase ?? 'finished',
    feedback: decision?.phase === 'feedback' ? { kind: decision.kind, eventId: decision.eventId, endsAt: decision.endsAt } : null,
    timer: decision && decision.phase !== 'feedback' ? {
      id: decision.id, endsAt: decision.endsAt, durationMs: decision.durationMs,
      remainingMs: decision.expired ? 0 : Math.max(0, Math.min(decision.durationMs, decision.endsAt - now)),
      expired: decision.expired, ownsClock,
    } : null,
    responderIds: decision?.passed ? remainingResponders(game) : decision?.userId ? [decision.userId] : [],
    hasPassed: decision?.passed?.has(viewerId) ?? false,
    pending: pending && {
      action: pending.action, actorId: pending.actorId, targetId: pending.targetId, role: pending.role,
      block: pending.block && { ...pending.block },
      challenge: pending.challenge && { ...pending.challenge },
      proof: pending.proof && { ...pending.proof },
    },
    courtCount: game.court.length,
    seats: game.seats.map(({ userId, displayName, avatarId, isBot, coins, hand, placement, eliminationReason }) => ({
      userId, displayName, avatarId, ...(isBot && { isBot: true }), coins, eliminated: !!eliminationReason, placement, eliminationReason,
      influence: hand.map((card) => {
        if (card.revealed) return { kind: 'revealed', role: card.role }
        if (userId === viewerId || revealInfluence) return { kind: 'active', role: card.role }
        return { kind: 'face-down' }
      }),
    })),
    choice: ownsClock ? viewerDecision(game, viewer) : null,
    history: game.history.map((event) => ({ ...event })),
    result: result && {
      ...result, standings: result.standings.map((entry) => ({ ...entry })),
      players: result.players.map((entry) => ({
        ...entry, stats: { ...entry.stats }, influence: entry.influence.map((card) => ({ ...card })),
      })),
    },
  }
}
