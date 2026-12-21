import { randomInt, randomUUID } from 'node:crypto'
import { EXPLODING_KITTENS_CARDS, EXPLODING_KITTENS_CATS, EXPLODING_KITTENS_FEEDBACK, EXPLODING_KITTENS_TIMING } from '../../../shared/exploding-kittens-game.mjs'
import { dealPartyPack, shuffle } from './deck.js'

const catTitles = new Set(EXPLODING_KITTENS_CATS)
const effects = new Set(['attack', 'targeted', 'skip', 'see', 'alter', 'shuffle', 'bottom', 'favor'])
const comboSizes = new Map([['pair', 2], ['triple', 3], ['retrieve', 5]])
const historyLimit = 120

export function createExplodingKittensGame({
  roomId, players, firstPlayerId, pace = 'chill', now, matchId = randomUUID(), pickIndex = randomInt, makeId = randomUUID,
}) {
  if (!Object.hasOwn(EXPLODING_KITTENS_TIMING, pace)) throw new RangeError('Invalid Party Pack pace')
  if (!players.some(({ userId }) => userId === firstPlayerId) || new Set(players.map(({ userId }) => userId)).size !== players.length) {
    throw new RangeError('Invalid Party Pack roster')
  }
  const { hands, draw } = dealPartyPack(players.length, { pickIndex, makeId })
  const game = {
    roomId, matchId, pace, pickIndex, draw, discard: [], removed: [], pendingKitten: null,
    seats: players.map(({ userId, displayName, avatarId, isBot }, index) => ({
      userId, displayName, avatarId, isBot: isBot === true, hand: hands[index], placement: null,
    })),
    actorId: firstPlayerId, turn: 0, owed: 1, attackStack: [], remainingMs: null, reaction: null,
    decisionId: 0, decision: null, revision: 1, history: [], eventId: 0, privateEvents: new Map(), result: null,
  }
  record(game, 'deal', { actorId: firstPlayerId })
  feedback(game, 'deal', now)
  return game
}

function record(game, type, fields = {}) {
  const id = ++game.eventId
  game.history.push({ id, type, ...fields })
  if (game.history.length > historyLimit) game.history.shift()
  return id
}

function recordPrivate(game, userId, eventId, details) {
  const events = game.privateEvents.get(userId) ?? []
  events.push({ eventId, ...details })
  if (events.length > historyLimit) events.shift()
  game.privateEvents.set(userId, events)
}

const living = (game) => game.seats.filter(seat => !seat.placement)
const livingSeat = (game, id) => game.seats.find(seat => seat.userId === id && !seat.placement)
const actor = (game) => livingSeat(game, game.actorId)
const paceTiming = (game) => EXPLODING_KITTENS_TIMING[game.pace]

function nextLivingSeat(game, fromId) {
  const index = game.seats.findIndex(seat => seat.userId === fromId)
  for (let offset = 1; offset <= game.seats.length; offset++) {
    const seat = game.seats[(index + offset) % game.seats.length]
    if (!seat.placement) return seat
  }
}

function decision(game, phase, chooserId, now, delay, fields = {}) {
  game.decision = {
    id: ++game.decisionId, phase, chooserId, endsAt: delay === null ? null : now + delay, durationMs: delay,
    expired: false, ...fields,
  }
}

function feedback(game, beat, now, duration = EXPLODING_KITTENS_FEEDBACK[beat]) {
  decision(game, 'feedback', null, now, duration, { beat })
}

function resumeTurn(game, now) {
  decision(game, 'turn', game.actorId, now, game.remainingMs, { durationMs: paceTiming(game).turnMs })
}

function startTurn(game, now, seat, attackStack = []) {
  game.actorId = seat.userId
  game.turn++
  game.attackStack = attackStack
  game.owed = attackStack.reduce((total, attack) => total + attack.remainingTurns, 0) || 1
  game.remainingMs = paceTiming(game).turnMs
  record(game, 'turn', { actorId: game.actorId, owed: game.owed })
  resumeTurn(game, now)
}

function finish(game, reason) {
  const winner = reason === 'winner' ? living(game)[0] : undefined
  if (winner) winner.placement = { userId: winner.userId, place: 1, reason: 'winner' }
  if (game.pendingKitten) game.removed.push(game.pendingKitten.card)
  game.pendingKitten = null
  game.reaction = null
  game.actorId = null
  game.owed = 0
  game.attackStack = []
  game.decision = null
  game.decisionId++
  game.result = {
    reason, winnerId: winner?.userId ?? null,
    placements: game.seats.flatMap(seat => seat.placement ? [seat.placement] : []).sort((a, b) => a.place - b.place),
  }
  record(game, 'finish', { actorId: winner?.userId })
}

function endTurn(game, now) {
  if (living(game).length <= 1) return finish(game, 'winner')
  const seat = actor(game)
  if (seat && game.owed > 1) {
    const [first, ...rest] = game.attackStack
    const remaining = first.remainingTurns > 1 ? [{ ...first, remainingTurns: first.remainingTurns - 1 }, ...rest] : rest
    return startTurn(game, now, seat, remaining)
  }
  startTurn(game, now, nextLivingSeat(game, game.actorId))
}

function saveTurnTime(game, now) {
  const { endsAt } = game.decision
  game.remainingMs = endsAt === null ? null : Math.max(0, endsAt - now)
}

function spend(game, seat, cards) {
  const ids = new Set(cards.map(card => card.id))
  seat.hand = seat.hand.filter(card => !ids.has(card.id))
  game.discard.unshift(...[...cards].reverse())
}

function findPayment(hand, ids, count) {
  if (!Array.isArray(ids) || ids.length !== count || new Set(ids).size !== count) return
  const byId = new Map(hand.map(card => [card.id, card]))
  const cards = ids.map(id => byId.get(id))
  if (cards.every(Boolean)) return cards
}

function catPayment(cards, feralAs) {
  const named = cards.filter(card => card.kind !== 'feral').map(card => card.kind)
  if (named.some(kind => !catTitles.has(kind))) return
  const unique = new Set(named)
  const ferals = cards.length - named.length
  if (!ferals && feralAs !== undefined) return
  if (cards.length === 5) {
    if (ferals > 1 || unique.size !== named.length) return
    const missing = EXPLODING_KITTENS_CATS.find(kind => !unique.has(kind))
    if (ferals && feralAs !== undefined && feralAs !== missing) return
    return { feralAs: missing }
  }
  if (unique.size > 1) return
  const represented = feralAs ?? named[0]
  if (ferals && (!catTitles.has(represented) || (named.length && represented !== named[0]))) return
  return { feralAs: ferals ? represented : undefined }
}

function makePlay(game, seat, command) {
  const { targetId, wanted } = command
  let { feralAs } = command
  let kind, cards
  if (command.type === 'play-card') {
    cards = findPayment(seat.hand, [command.cardId], 1)
    kind = cards?.[0].kind
    if (!effects.has(kind) || wanted !== undefined || feralAs !== undefined) return
  } else {
    kind = command.combo
    const count = comboSizes.get(kind)
    if (!count) return
    cards = findPayment(seat.hand, command.cardIds, count)
    const payment = cards && catPayment(cards, feralAs)
    if (!payment) return
    feralAs = payment.feralAs
    if (kind === 'triple' ? wanted === 'kitten' || typeof wanted !== 'string' || !Object.hasOwn(EXPLODING_KITTENS_CARDS, wanted)
      : wanted !== undefined) return
  }
  const needsTarget = ['targeted', 'favor', 'pair', 'triple'].includes(kind)
  if (needsTarget ? !livingSeat(game, targetId) || (targetId === seat.userId && kind !== 'targeted') : targetId !== undefined) return
  return { kind, actorId: seat.userId, cards, targetId, wanted, feralAs }
}

function openReaction(game, lastActorId, now) {
  decision(game, 'reaction', null, now, paceTiming(game).reactionMs, { lastActorId, passed: new Set() })
}

function allPassed(game) {
  const { lastActorId, passed } = game.decision
  return living(game).every(seat => seat.userId === lastActorId || passed.has(seat.userId))
}

function transfer(game, giver, receiver, card, now) {
  const eventId = record(game, 'transfer', { actorId: receiver.userId, targetId: giver.userId, transferred: Boolean(card) })
  if (!card) return resumeTurn(game, now)
  giver.hand.splice(giver.hand.indexOf(card), 1)
  receiver.hand.push(card)
  recordPrivate(game, giver.userId, eventId, { card, transfer: true })
  recordPrivate(game, receiver.userId, eventId, { card, transfer: true })
  feedback(game, 'transfer', now)
}

function revealKitten(game, card, source, now) {
  game.pendingKitten = { card, source }
  record(game, 'kitten', { actorId: game.actorId, card, source })
  feedback(game, 'reveal', now)
}

function drawCard(game, source, now) {
  const card = source === 'bottom' ? game.draw.pop() : game.draw.shift()
  const seat = actor(game)
  if (!card) return endTurn(game, now)
  if (card.kind === 'kitten') return revealKitten(game, card, source, now)
  seat.hand.push(card)
  const eventId = record(game, 'draw', { actorId: seat.userId, source })
  recordPrivate(game, seat.userId, eventId, { card })
  endTurn(game, now)
}

function attackPreview(game, play) {
  if (play.kind !== 'attack' && play.kind !== 'targeted') return null
  const target = play.kind === 'attack' ? nextLivingSeat(game, play.actorId) : livingSeat(game, play.targetId)
  return target ? { targetId: target.userId, owedTurns: 2 + (game.attackStack.length ? game.owed : 0) } : null
}

function finishReaction(game, now) {
  const { play, nopeCount } = game.reaction
  game.reaction = null
  const seat = actor(game)
  const target = livingSeat(game, play.targetId)
  if (nopeCount % 2 || (play.targetId && !target)) {
    record(game, 'canceled', { play })
    return resumeTurn(game, now)
  }
  const choiceMs = paceTiming(game).choiceMs
  switch (play.kind) {
    case 'attack':
    case 'targeted': {
      const { targetId, owedTurns } = attackPreview(game, play)
      const id = record(game, 'attack', { actorId: seat.userId, targetId, owed: owedTurns })
      return startTurn(game, now, livingSeat(game, targetId), [
        ...game.attackStack, { id, actorId: seat.userId, card: play.cards[0], remainingTurns: 2 },
      ])
    }
    case 'skip':
      record(game, 'skip', { actorId: seat.userId })
      return endTurn(game, now)
    case 'bottom':
      return drawCard(game, 'bottom', now)
    case 'shuffle':
      shuffle(game.draw, game.pickIndex)
      record(game, 'shuffle', { actorId: seat.userId })
      return resumeTurn(game, now)
    case 'see':
      record(game, 'peek', { actorId: seat.userId })
      return decision(game, 'peek', seat.userId, now, game.remainingMs, { durationMs: paceTiming(game).turnMs })
    case 'alter':
      return decision(game, 'reorder', seat.userId, now, choiceMs)
    case 'retrieve':
      return decision(game, 'retrieve', seat.userId, now, choiceMs)
    case 'favor':
      if (target.hand.length) return decision(game, 'favor', target.userId, now, choiceMs)
      return transfer(game, target, seat, undefined, now)
    case 'pair':
    case 'triple': {
      const cards = play.kind === 'pair' ? target.hand : target.hand.filter(card => card.kind === play.wanted)
      return transfer(game, target, seat, cards.length ? cards[game.pickIndex(cards.length)] : undefined, now)
    }
  }
}

function retrieveCard(game, card, now) {
  game.discard.splice(game.discard.indexOf(card), 1)
  record(game, 'retrieve', { actorId: game.actorId, card, source: 'discard' })
  if (card.kind === 'kitten') return revealKitten(game, card, 'discard', now)
  actor(game).hand.push(card)
  feedback(game, 'retrieve', now)
}

function putKittenBack(game, position, now) {
  game.draw.splice(position - 1, 0, game.pendingKitten.card)
  game.pendingKitten = null
  const eventId = record(game, 'insert', { actorId: game.actorId })
  recordPrivate(game, game.actorId, eventId, { position })
  feedback(game, 'insert', now)
}

function eliminate(game, seat, reason) {
  seat.placement = { userId: seat.userId, place: living(game).length, reason }
  const transfers = game.privateEvents.get(seat.userId)?.filter(event => event.transfer)
  if (transfers?.length) game.privateEvents.set(seat.userId, transfers)
  else game.privateEvents.delete(seat.userId)
}

export function advanceExplodingKittensFeedback(game, id, now) {
  const current = game.decision
  if (current?.phase !== 'feedback' || current.id !== id || now < current.endsAt) return false
  switch (current.beat) {
    case 'deal':
      startTurn(game, now, actor(game))
      break
    case 'transfer':
    case 'retrieve':
      if (actor(game)) resumeTurn(game, now)
      else endTurn(game, now)
      break
    case 'insert':
    case 'explode':
      endTurn(game, now)
      break
    case 'defuse':
      decision(game, 'insert', game.actorId, now, paceTiming(game).choiceMs)
      break
    case 'reveal': {
      const seat = actor(game)
      const defuse = seat.hand.find(card => card.kind === 'defuse')
      if (defuse) {
        spend(game, seat, [defuse])
        record(game, 'defuse', { actorId: seat.userId, card: defuse })
        feedback(game, 'defuse', now)
      } else {
        const { card } = game.pendingKitten
        const cards = [card, ...seat.hand]
        game.pendingKitten = null
        game.discard.unshift(...cards)
        seat.hand = []
        eliminate(game, seat, 'exploded')
        game.owed = 0
        record(game, 'explode', { actorId: seat.userId, cards })
        feedback(game, 'explode', now, living(game).length === 1
          ? EXPLODING_KITTENS_FEEDBACK.finalExplosion : EXPLODING_KITTENS_FEEDBACK.explode)
      }
      break
    }
  }
  game.revision++
  return true
}

function applyTurnAction(game, seat, command, now) {
  if (command.type === 'draw') {
    drawCard(game, 'top', now)
    return
  }
  if (command.type !== 'play-card' && command.type !== 'play-combo') return 'INVALID_ACTION'
  const play = makePlay(game, seat, command)
  if (!play) return 'INVALID_PLAY'
  saveTurnTime(game, now)
  spend(game, seat, play.cards)
  const playId = record(game, 'play', { play })
  game.reaction = { play, playId, nopeCount: 0, responses: [] }
  openReaction(game, seat.userId, now)
}

function applyReaction(game, seat, command, now) {
  const { passed, lastActorId } = game.decision
  if (lastActorId === seat.userId || passed.has(seat.userId)) return 'CANNOT_REACT'
  if (command.type === 'pass') {
    passed.add(seat.userId)
    if (allPassed(game)) finishReaction(game, now)
    return
  }
  if (command.type !== 'nope') return 'INVALID_ACTION'
  const card = seat.hand.find(card => card.id === command.cardId && card.kind === 'nope')
  if (!card) return 'INVALID_CARD'
  spend(game, seat, [card])
  const { reaction } = game
  reaction.nopeCount++
  const type = reaction.nopeCount % 2 ? 'nope' : 'yup'
  const { play, playId, responses } = reaction
  const reactionTo = responses.at(-1)?.id ?? playId
  const id = record(game, type, { actorId: seat.userId, card, reactionTo, playId })
  reaction.responses = [...responses, { id, type, actorId: seat.userId, card }]
  openReaction(game, seat.userId, now)
}

function applyChoice(game, seat, command, now) {
  switch (game.decision.phase) {
    case 'peek':
      if (command.type !== 'done-peek') return 'INVALID_ACTION'
      saveTurnTime(game, now)
      resumeTurn(game, now)
      return
    case 'reorder': {
      if (command.type !== 'reorder') return 'INVALID_ACTION'
      const prefix = game.draw.slice(0, 3)
      const permutation = findPayment(prefix, command.cardIds, prefix.length)
      if (!permutation) return 'INVALID_ORDER'
      game.draw.splice(0, prefix.length, ...permutation)
      record(game, 'reorder', { actorId: seat.userId })
      resumeTurn(game, now)
      return
    }
    case 'insert':
      if (command.type !== 'insert') return 'INVALID_ACTION'
      if (!Number.isInteger(command.position) || command.position < 1 || command.position > game.draw.length + 1) return 'INVALID_POSITION'
      putKittenBack(game, command.position, now)
      return
    case 'retrieve': {
      if (command.type !== 'take-discard') return 'INVALID_ACTION'
      const card = game.discard.find(card => card.id === command.cardId)
      if (!card) return 'INVALID_CARD'
      retrieveCard(game, card, now)
      return
    }
    case 'favor': {
      if (command.type !== 'give-favor') return 'INVALID_ACTION'
      const card = seat.hand.find(card => card.id === command.cardId)
      if (!card) return 'INVALID_CARD'
      transfer(game, seat, actor(game), card, now)
      return
    }
    default:
      return 'INVALID_ACTION'
  }
}

export function applyExplodingKittensAction(game, userId, decisionId, command, now) {
  if (game.result) return 'GAME_FINISHED'
  const current = game.decision
  if (decisionId !== current.id) return 'STALE_DECISION'
  if (current.phase === 'feedback') return 'FEEDBACK_PENDING'
  const seat = livingSeat(game, userId)
  if (!seat) return 'NOT_A_LIVING_PLAYER'
  if (current.phase !== 'reaction' && userId !== current.chooserId) return 'NOT_YOUR_DECISION'
  if (current.expired || (current.endsAt !== null && now >= current.endsAt)) return 'TIME_EXPIRED'
  if (!command || typeof command !== 'object' || Array.isArray(command) || typeof command.type !== 'string') return 'INVALID_ACTION'
  const issue = current.phase === 'turn' ? applyTurnAction(game, seat, command, now)
    : current.phase === 'reaction' ? applyReaction(game, seat, command, now) : applyChoice(game, seat, command, now)
  if (!issue) game.revision++
  return issue ?? null
}

export function explodingKittensClockOwners(game) {
  const current = game.decision
  if (!current || current.phase === 'feedback' || current.endsAt === null) return []
  return current.phase === 'reaction'
    ? living(game).filter(({ userId }) => userId !== current.lastActorId && !current.passed.has(userId)).map(({ userId }) => userId)
    : [current.chooserId]
}

export function lockExplodingKittensClock(game, now) {
  const current = game.decision
  if (!current || current.phase === 'feedback' || current.expired || current.endsAt === null || now < current.endsAt) return null
  const owners = explodingKittensClockOwners(game)
  current.expired = true
  game.revision++
  return owners
}

export function expireExplodingKittensChoice(game, id, now) {
  const current = game.decision
  if (current?.id !== id || !current.expired) return false
  switch (current.phase) {
    case 'turn':
    case 'peek':
      drawCard(game, 'top', now)
      break
    case 'reaction':
      finishReaction(game, now)
      break
    case 'reorder':
      resumeTurn(game, now)
      break
    case 'insert':
      putKittenBack(game, game.pickIndex(game.draw.length + 1) + 1, now)
      break
    case 'retrieve':
      if (game.discard.length) retrieveCard(game, game.discard[game.pickIndex(game.discard.length)], now)
      else resumeTurn(game, now)
      break
    case 'favor': {
      const giver = livingSeat(game, current.chooserId)
      if (giver) transfer(game, giver, actor(game), giver.hand.length ? giver.hand[game.pickIndex(giver.hand.length)] : undefined, now)
      else resumeTurn(game, now)
      break
    }
  }
  game.revision++
  return true
}

function removeKittenForForfeit(game, wasActor) {
  if (wasActor && game.pendingKitten) {
    game.removed.push(game.pendingKitten.card)
    game.pendingKitten = null
    return -1
  }
  const indexes = game.draw.flatMap((card, index) => card.kind === 'kitten' ? [index] : [])
  if (!indexes.length) return -1
  const index = indexes[game.pickIndex(indexes.length)]
  game.removed.push(...game.draw.splice(index, 1))
  return index
}

export function departExplodingKittensGame(game, userId, now) {
  const seat = !game.result && livingSeat(game, userId)
  if (!seat) return false
  const current = game.decision
  if (living(game).length === 1) {
    if (current?.beat === 'explode') return false
    finish(game, 'winner')
    game.revision++
    return true
  }
  const wasActor = game.actorId === userId
  eliminate(game, seat, 'forfeit')
  game.removed.push(...seat.hand)
  seat.hand = []
  const removedIndex = removeKittenForForfeit(game, wasActor)
  record(game, 'forfeit', { actorId: userId })

  if (living(game).length <= 1) finish(game, 'winner')
  else if (wasActor && current.beat !== 'transfer' && current.beat !== 'retrieve') {
    if (game.reaction) record(game, 'canceled', { play: game.reaction.play })
    game.reaction = null
    startTurn(game, now, nextLivingSeat(game, userId))
  } else if (current.phase === 'reaction') {
    if (game.reaction.play.targetId === userId) finishReaction(game, now)
    else if (!current.expired && allPassed(game)) finishReaction(game, now)
  } else if (current.phase === 'favor' && current.chooserId === userId) {
    record(game, 'transfer', { actorId: game.actorId, targetId: userId, transferred: false })
    resumeTurn(game, now)
  } else if (removedIndex >= 0 && !current.expired &&
    (current.phase === 'insert' || (removedIndex < 3 && (current.phase === 'peek' || current.phase === 'reorder')))) {
    decision(game, current.phase, current.chooserId, now,
      current.endsAt === null ? null : Math.max(0, current.endsAt - now), { durationMs: current.durationMs })
  }
  game.revision++
  return true
}

export function stopExplodingKittensGame(game) {
  if (game.result) return false
  finish(game, 'end-early')
  game.revision++
  return true
}

function choiceView(game, seat) {
  const current = game.decision
  if (!seat || !current || current.expired) return null
  if (current.phase === 'reaction') {
    if (current.lastActorId === seat.userId) return null
    const passed = current.passed.has(seat.userId)
    return { type: 'reaction', passed, nopeCardIds: passed ? [] : seat.hand.filter(card => card.kind === 'nope').map(card => card.id) }
  }
  if (current.chooserId !== seat.userId) return null
  switch (current.phase) {
    case 'turn':
      return {
        type: 'turn', canDraw: game.draw.length > 0, playableCardIds: seat.hand.filter(card => effects.has(card.kind)).map(card => card.id),
        opponentIds: living(game).filter(({ userId }) => userId !== seat.userId).map(({ userId }) => userId),
      }
    case 'peek':
    case 'reorder':
      return { type: current.phase, cards: game.draw.slice(0, 3) }
    case 'favor':
      return { type: 'favor', cards: [...seat.hand] }
    case 'retrieve':
      return { type: 'retrieve', cards: [...game.discard] }
    case 'insert':
      return { type: 'insert', positions: game.draw.length + 1 }
    default:
      return null
  }
}

export function explodingKittensView(game, userId, roomPlayers = [], watchedUserId, now = Date.now()) {
  if (!game) return null
  const seat = !game.result && livingSeat(game, userId)
  const watched = !userId && !game.result && livingSeat(game, watchedUserId)
  const { decision: current, reaction, result } = game
  const clockOwners = current && !current.expired ? explodingKittensClockOwners(game) : []
  const members = new Map(roomPlayers.map(player => [player.userId, player]))
  const privateEvents = game.privateEvents.get(userId) ?? []
  return {
    roomId: game.roomId, matchId: game.matchId, revision: game.revision, decisionId: game.decisionId,
    pace: game.pace, phase: current?.phase ?? 'finished', activePlayerId: game.actorId, turn: game.turn, owedTurns: game.owed,
    drawCount: game.draw.length, discard: [...game.discard], revealedKitten: game.pendingKitten?.card ?? null,
    chooserId: current?.chooserId ?? null,
    seats: game.seats.map(({ userId, displayName, avatarId, isBot, hand, placement }) => {
      const member = members.get(userId)
      return {
        userId, displayName: member?.displayName ?? displayName, avatarId: member?.avatarId ?? avatarId,
        isConnected: isBot || (member?.isConnected ?? false), isBot, handCount: hand.length, placement,
      }
    }),
    hand: seat ? [...seat.hand] : [], choice: choiceView(game, seat),
    watching: watched ? { userId: watched.userId, hand: [...watched.hand], choice: choiceView(game, watched) } : null,
    timer: current && current.phase !== 'feedback' && current.endsAt !== null ? {
      endsAt: current.endsAt, durationMs: current.durationMs,
      remainingMs: current.expired ? 0 : Math.max(0, Math.min(current.durationMs, current.endsAt - now)),
      expired: current.expired,
      isOwner: Boolean(seat) && clockOwners.includes(userId),
    } : null,
    feedback: current?.phase === 'feedback' ? { beat: current.beat, endsAt: current.endsAt } : null,
    attackStack: [...game.attackStack],
    reaction: reaction ? {
      ...reaction, attack: attackPreview(game, reaction.play), lastActorId: current.lastActorId, pendingUserIds: clockOwners,
    } : null,
    history: [...game.history],
    privateEvents: seat ? [...privateEvents] : privateEvents.filter(event => event.transfer),
    result,
  }
}
