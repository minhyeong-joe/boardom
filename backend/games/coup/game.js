import { COUP_ACTIONS, COUP_ROLES, COUP_TIME_SECONDS } from '../../../shared/coup-game.mjs'
import { COUP_PLAYER_COUNTS } from '../../../shared/coup-room.mjs'

const living = (game) => game.seats.filter((seat) => !seat.placement)
const seatFor = (game, userId) => game.seats.find((seat) => seat.userId === userId)
const activeSlots = (seat) => seat.hand.flatMap((card, slot) => card.revealed ? [] : [slot])

function shuffle(cards, pickIndex) {
  for (let index = cards.length - 1; index > 0; index--) {
    const other = pickIndex(index + 1)
    const card = cards[index]
    cards[index] = cards[other]
    cards[other] = card
  }
}

export function createCoupGame({ roomId, matchId, players, firstPlayerId, pace, now, pickIndex }) {
  const count = players.length
  if (!COUP_PLAYER_COUNTS.includes(count) || new Set(players.map(({ userId }) => userId)).size !== count ||
      !players.some(({ userId }) => userId === firstPlayerId) || !Object.hasOwn(COUP_TIME_SECONDS, pace)) {
    throw new RangeError('Invalid Coup setup')
  }
  const court = COUP_ROLES.flatMap((role) => Array.from({ length: 3 }, () => ({ role, revealed: false })))
  shuffle(court, pickIndex)
  const seats = players.map(({ userId, displayName, avatarId }) => ({
    userId, displayName, avatarId,
    coins: count === 2 && userId === firstPlayerId ? 1 : 2,
    hand: [court.pop(), court.pop()],
  }))
  const game = {
    roomId, matchId, seats, court, pickIndex, firstPlayerId, pace,
    turn: 1, turnOwnerId: firstPlayerId, revision: 0, decisionId: 0,
    pending: null, decision: null, history: [], result: null,
  }
  openDecision(game, now, { phase: 'turn', userId: firstPlayerId }, 'turn')
  return game
}

function record(game, event) {
  game.history.push({ id: game.history.length + 1, turn: game.turn, ...event })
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
  if (!decision || decision.expired) return []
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
  }
  record(game, { type: 'finished', reason, winnerId: game.result.winnerId })
}

function returnDraws(game) {
  if (game.decision.draws) {
    game.court.push(...game.decision.draws)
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

function changeCoins(game, seat, amount) {
  if (!amount) return
  seat.coins += amount
  record(game, { type: 'coins', userId: seat.userId, amount })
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
  record(game, { type: 'revealed', userId: seat.userId, slot, role: card.role, reason })
}

function resolveAction(game, now) {
  const { action, actorId, targetId } = game.pending
  const actor = seatFor(game, actorId)
  const target = seatFor(game, targetId)
  if (COUP_ACTIONS[action].gain) changeCoins(game, actor, COUP_ACTIONS[action].gain)
  if (action === 'steal') {
    const amount = Math.min(target.coins, 2)
    changeCoins(game, target, -amount)
    changeCoins(game, actor, amount)
    return advance(game, now, amount ? 'resolved' : 'no-target')
  }
  if (action === 'coup' || action === 'assassinate') {
    if (target.placement) return advance(game, now, 'no-target')
    return openDecision(game, now, { phase: 'influence-loss', userId: targetId, continuation: 'resolve', reason: action }, 'private')
  }
  if (action === 'exchange' && living(game).length > 1) {
    return openDecision(game, now, { phase: 'exchange', userId: actorId, draws: [game.court.pop(), game.court.pop()] }, 'private')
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
  record(game, { type: 'declared', ...game.pending })
  changeCoins(game, actor, -cost)
  if (role) openResponse(game, now, 'action-challenge')
  else if (action === 'foreign-aid') offerBlock(game, now)
  else resolveAction(game, now)
}

function closeResponse(game, now) {
  switch (game.decision.phase) {
    case 'action-challenge': return offerBlock(game, now)
    case 'block': return resolveAction(game, now)
    case 'block-challenge': return advance(game, now, 'blocked')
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
    record(game, { type: 'blocked', userId, role: choice.role })
    return openResponse(game, now, 'block-challenge')
  }
  if (choice.type !== 'challenge') return 'INVALID_ACTION'
  const { actorId, role, block } = game.pending
  const claim = phase === 'block-challenge' ? 'block' : 'action'
  const claimant = claim === 'block' ? block : { userId: actorId, role }
  game.pending.challenge = { claim, challengerId: userId, claimantId: claimant.userId, role: claimant.role }
  record(game, { type: 'challenged', ...game.pending.challenge })
  openDecision(game, now, { phase: 'proof', userId: claimant.userId }, 'private')
}

function finishLoss(game, now, continuation) {
  delete game.pending.challenge
  switch (continuation) {
    case 'action-proven': return offerBlock(game, now)
    case 'action-conceded': return advance(game, now, 'challenged')
    case 'block-proven': return advance(game, now, 'blocked')
    case 'block-conceded': return resolveAction(game, now)
    case 'resolve': return advance(game, now, 'resolved')
  }
}

function answerChallenge(game, now, seat, choice) {
  const { claim, challengerId, role } = game.pending.challenge
  const proving = choice.type === 'prove'
  if (!proving && choice.type !== 'concede') return 'INVALID_ACTION'
  if (proving) {
    if (!activeSlots(seat).includes(choice.slot) || seat.hand[choice.slot].role !== role) return 'INVALID_PROOF'
    game.court.push(seat.hand[choice.slot])
    shuffle(game.court, game.pickIndex)
    seat.hand[choice.slot] = game.court.pop()
    record(game, { type: 'proved', userId: seat.userId, role })
  } else {
    record(game, { type: 'conceded', userId: seat.userId })
    if (claim === 'action' && game.pending.action === 'assassinate') changeCoins(game, seat, COUP_ACTIONS.assassinate.cost)
  }
  const loser = proving ? seatFor(game, challengerId) : seat
  const continuation = `${claim}-${proving ? 'proven' : 'conceded'}`
  if (loser.placement) return finishLoss(game, now, continuation)
  openDecision(game, now, { phase: 'influence-loss', userId: loser.userId, continuation, reason: 'challenge' }, 'private')
}

function loseInfluence(game, now, seat, { type, slot }) {
  if (type !== 'reveal' || !activeSlots(seat).includes(slot)) return 'INVALID_INFLUENCE'
  const { reason, continuation } = game.decision
  reveal(game, seat, slot, reason)
  if (!activeSlots(seat).length) eliminate(game, seat, 'influence')
  finishLoss(game, now, continuation)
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
  advance(game, now, 'resolved')
}

export function applyCoupAction(game, userId, decisionId, choice, now) {
  const decision = game.decision
  if (!decision) return 'MATCH_FINISHED'
  if (decision.id !== decisionId) return 'STALE_DECISION'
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
  if (!decision || decision.expired || now < decision.endsAt) return null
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
  for (const slot of activeSlots(seat)) reveal(game, seat, slot, 'departure')
  eliminate(game, seat, 'departure')
  const { pending, decision } = game
  if (game.turnOwnerId === userId || living(game).length === 1) {
    advance(game, now, 'cancelled')
  } else if (pending?.block?.userId === userId) {
    record(game, { type: 'block-withdrawn', userId })
    delete pending.block
    if (decision.phase === 'influence-loss' && decision.userId !== userId) {
      decision.continuation = 'block-conceded'
    } else {
      delete pending.challenge
      resolveAction(game, now)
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
    case 'influence-loss': return { phase, slots: activeSlots(seat) }
    case 'exchange': return {
      phase, keepCount: activeSlots(seat).length,
      options: exchangePool(game, seat).map(({ card, slot }) => ({ role: card.role, ...(slot !== undefined && { slot }) })),
    }
  }
}

export function coupGameView(game, viewerId) {
  if (!game) return null
  const { roomId, matchId, revision, decisionId, turn, turnOwnerId, firstPlayerId, pace, decision, pending, result } = game
  const viewer = seatFor(game, viewerId)
  const ownsClock = coupClockOwners(game).includes(viewerId)
  return {
    roomId, matchId, revision, decisionId, turn, turnOwnerId, firstPlayerId, pace,
    phase: decision?.phase ?? 'finished',
    timer: decision && {
      id: decision.id, endsAt: decision.endsAt, durationMs: decision.durationMs, expired: decision.expired, ownsClock,
    },
    responderIds: decision?.passed ? remainingResponders(game) : decision?.userId ? [decision.userId] : [],
    hasPassed: decision?.passed?.has(viewerId) ?? false,
    pending: pending && {
      action: pending.action, actorId: pending.actorId, targetId: pending.targetId, role: pending.role,
      block: pending.block && { ...pending.block },
      challenge: pending.challenge && { ...pending.challenge },
    },
    courtCount: game.court.length,
    seats: game.seats.map(({ userId, displayName, avatarId, coins, hand, placement, eliminationReason }) => ({
      userId, displayName, avatarId, coins, eliminated: !!eliminationReason, placement, eliminationReason,
      influence: hand.map((card) => {
        if (card.revealed) return { kind: 'revealed', role: card.role }
        if (userId === viewerId) return { kind: 'active', role: card.role }
        return { kind: 'face-down' }
      }),
    })),
    choice: ownsClock ? viewerDecision(game, viewer) : null,
    history: game.history.map((event) => ({ ...event })),
    result: result && { ...result, standings: result.standings.map((entry) => ({ ...entry })) },
  }
}
