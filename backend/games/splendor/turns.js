import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_GEMS, SPLENDOR_TIERS, SPLENDOR_TOKEN_LIMIT } from '../../../shared/splendor-room.mjs'
import { completedSplendorMatch, getPrestige } from './results.js'

const gemColors = SPLENDOR_GEMS.filter((gem) => gem !== 'gold')
const reservationLimit = 3
const pairMinimumSupply = 4

export function createTurnPlayer({ userId, username, avatarId }) {
  return {
    userId,
    displayName: username,
    avatarId,
    tokens: Object.fromEntries(SPLENDOR_GEMS.map((gem) => [gem, 0])),
    reservedCards: [],
    revealedReservations: new Set(),
    purchasedCards: [],
    claimedNobles: [],
  }
}

export function getActivePlayer(game) {
  if (game.phase === 'finished') return null
  return game.players[(game.turnNumber - 1) % game.players.length]
}

export function getRound(game, turnNumber = game.turnNumber) {
  return Math.ceil(turnNumber / game.players.length)
}

export function getBonuses(player) {
  const bonuses = Object.fromEntries(gemColors.map((gem) => [gem, 0]))
  for (const { bonus } of player.purchasedCards) bonuses[bonus]++
  return bonuses
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function tokenCounts(value) {
  if (!isRecord(value)) return null
  const counts = Object.entries(value)
  if (counts.some(([gem, count]) =>
    !SPLENDOR_GEMS.includes(gem) || !Number.isSafeInteger(count) || count < 0 || count > SPLENDOR_TOKEN_LIMIT,
  )) return null
  return Object.fromEntries(counts)
}

function countTokens(counts) {
  return Object.values(counts).reduce((total, count) => total + count, 0)
}

function transferTokens(from, to, counts) {
  for (const [gem, count] of Object.entries(counts)) {
    from[gem] -= count
    to[gem] += count
  }
}

function hasCounts(inventory, counts) {
  return Object.entries(counts).every(([gem, count]) => inventory[gem] >= count)
}

function availableColors(game) {
  return gemColors.filter((gem) => game.supply[gem] > 0)
}

function takeTokens(game, player, { tokens }) {
  const counts = tokenCounts(tokens)
  if (!counts || counts.gold || !hasCounts(game.supply, counts)) return 'INVALID_TAKE'
  const selected = gemColors.filter((gem) => counts[gem] > 0)
  const total = countTokens(counts)
  const isPair = selected.length === 1 && total === 2 && game.supply[selected[0]] >= pairMinimumSupply
  const distinctCount = Math.min(3, availableColors(game).length)
  const isDistinct = total > 0 && selected.length === total && total === distinctCount
  if (!isPair && !isDistinct) return 'INVALID_TAKE'

  transferTokens(game.supply, player.tokens, counts)
  return { tokens: counts }
}

function findMarketCard(game, cardId) {
  for (const tier of SPLENDOR_TIERS) {
    const slot = game.market[tier].findIndex((card) => card?.id === cardId)
    if (slot !== -1) return { card: game.market[tier][slot], slot }
  }
}

function refillMarket(game, { card, slot }) {
  game.market[card.tier][slot] = game.decks[card.tier].shift() ?? null
}

function commitReservation(game, player, { source, card, slot }) {
  if (source === 'market') {
    refillMarket(game, { card, slot })
    player.revealedReservations.add(card.id)
  } else {
    game.decks[card.tier].shift()
  }
  player.reservedCards.push(card)
}

function reserveCard(game, player, { source, tier, cardId }) {
  if (player.reservedCards.length >= reservationLimit) return 'RESERVATION_LIMIT'

  let card
  let slot
  if (source === 'market' && typeof cardId === 'string') {
    const target = findMarketCard(game, cardId)
    if (!target) return 'CARD_UNAVAILABLE'
    card = target.card
    slot = target.slot
  } else if (source === 'deck' && SPLENDOR_TIERS.includes(tier)) {
    card = game.decks[tier][0]
    if (!card) return 'CARD_UNAVAILABLE'
  } else {
    return 'INVALID_ACTION'
  }

  const gold = game.supply.gold > 0 ? 1 : 0
  if (gold) transferTokens(game.supply, player.tokens, { gold })
  const details = { source, tier: card.tier, gold, ...(source === 'market' && { card }) }
  const reservation = { source, card, slot }
  // Delay revealing a deck card or market replacement until the player commits.
  if (countTokens(player.tokens) > SPLENDOR_TOKEN_LIMIT) return { ...details, reservation }
  commitReservation(game, player, reservation)
  return details
}

function discountedCost(card, bonuses) {
  return Object.fromEntries(gemColors.map((gem) => [
    gem, Math.max(0, (card.cost[gem] ?? 0) - bonuses[gem]),
  ]))
}

function defaultPayment(cost, tokens) {
  const payment = Object.fromEntries(gemColors.map((gem) => [gem, Math.min(cost[gem], tokens[gem])]))
  payment.gold = countTokens(cost) - countTokens(payment)
  return payment
}

function affordablePurchase(card, tokens, bonuses) {
  const cost = discountedCost(card, bonuses)
  const payment = defaultPayment(cost, tokens)
  return payment.gold <= tokens.gold ? { cost, payment } : null
}

export function getAffordableCardIds(game, player) {
  const bonuses = getBonuses(player)
  const affordableIds = (cards) => cards.flatMap((card) =>
    card && affordablePurchase(card, player.tokens, bonuses) ? [card.id] : [],
  )
  return {
    affordableMarketCardIds: affordableIds(Object.values(game.market).flat()),
    affordableReservedCardIds: affordableIds(player.reservedCards),
  }
}

function isValidPayment(cost, inventory, payment) {
  return hasCounts(inventory, payment) &&
    gemColors.every((gem) => (payment[gem] ?? 0) <= cost[gem]) &&
    countTokens(cost) === countTokens(payment)
}

function purchaseCard(game, player, { source, cardId, payment }) {
  if (typeof cardId !== 'string' || (source !== 'market' && source !== 'reserved')) return 'INVALID_ACTION'
  const target = source === 'market' ? findMarketCard(game, cardId) : undefined
  const reservedIndex = source === 'reserved' ? player.reservedCards.findIndex((card) => card.id === cardId) : -1
  const card = target?.card ?? player.reservedCards[reservedIndex]
  if (!card) return 'CARD_UNAVAILABLE'

  const cost = discountedCost(card, getBonuses(player))
  const spent = payment === undefined ? defaultPayment(cost, player.tokens) : tokenCounts(payment)
  if (!spent || !isValidPayment(cost, player.tokens, spent)) return 'INVALID_PAYMENT'

  transferTokens(player.tokens, game.supply, spent)
  player.purchasedCards.push(card)
  if (target) refillMarket(game, target)
  else {
    player.reservedCards.splice(reservedIndex, 1)
    player.revealedReservations.delete(cardId)
  }
  return { source, cardId, card, payment: spent }
}

function availableActions(game, player) {
  const colors = availableColors(game)
  const market = Object.values(game.market).flat().filter(Boolean)
  const canReserve = player.reservedCards.length < reservationLimit
  const marketCardIds = canReserve ? market.map(({ id }) => id) : []
  const deckTiers = canReserve ? SPLENDOR_TIERS.filter((tier) => game.decks[tier].length > 0) : []
  const bonuses = getBonuses(player)
  const purchase = []
  for (const [source, cards] of [['market', market], ['reserved', player.reservedCards]]) {
    for (const card of cards) {
      const quote = affordablePurchase(card, player.tokens, bonuses)
      if (quote) purchase.push({ source, cardId: card.id, ...quote })
    }
  }
  return {
    take: {
      distinctCount: Math.min(3, colors.length),
      colors,
      pairColors: colors.filter((gem) => game.supply[gem] >= pairMinimumSupply),
    },
    reserve: { marketCardIds, deckTiers },
    purchase,
    canPass: colors.length === 0 && marketCardIds.length === 0 && deckTiers.length === 0 && purchase.length === 0,
  }
}

export function getTurnOptions(game, player) {
  if (getActivePlayer(game) !== player) return null
  if (game.phase === 'action') return { type: 'action', ...availableActions(game, player) }
  if (game.phase === 'return-tokens') {
    return { type: 'return-tokens', count: countTokens(player.tokens) - SPLENDOR_TOKEN_LIMIT, canCancel: !!game.pendingOverflow }
  }
  return { type: 'choose-noble', nobleIds: getEligibleNobles(game, player).map(({ id }) => id) }
}

function passTurn(game, player) {
  if (!availableActions(game, player).canPass) return 'LEGAL_ACTION_AVAILABLE'
  return {}
}

export function getEligibleNobles(game, player) {
  const bonuses = getBonuses(player)
  return game.nobles.filter((noble) => hasCounts(bonuses, noble.requirements))
}

function claimNoble(game, player, noble) {
  game.nobles.splice(game.nobles.indexOf(noble), 1)
  player.claimedNobles.push(noble)
}

function finishTurn(game, player) {
  if (game.finalRound === null && getPrestige(player) >= (game.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE)) {
    game.finalRound = getRound(game)
  }
  if (game.finalRound !== null && game.turnNumber === game.finalRound * game.players.length) {
    game.phase = 'finished'
    game.result = completedSplendorMatch(game)
    return
  }
  game.turnNumber++
  game.phase = 'action'
}

function resolveNobleVisit(game, player) {
  const eligible = getEligibleNobles(game, player)
  if (eligible.length > 1) {
    game.phase = 'choose-noble'
    return
  }
  if (eligible.length === 1) claimNoble(game, player, eligible[0])
  finishTurn(game, player)
}

const actions = new Map([
  ['take-tokens', takeTokens],
  ['reserve-card', reserveCard],
  ['purchase-card', purchaseCard],
  ['pass', passTurn],
])

function appendHistory(game, player, type, details, turnNumber, claimedNoble) {
  game.history.push({
    revision: game.revision,
    turnNumber,
    round: getRound(game, turnNumber),
    userId: player.userId,
    type,
    ...details,
    ...(claimedNoble && { claimedNobleId: claimedNoble.id, claimedNoble }),
  })
}

function recordAction(game, player, { type }, details, turnNumber, claimedCount) {
  game.revision++
  appendHistory(game, player, type, details, turnNumber, player.claimedNobles[claimedCount])
  return { ok: true }
}

function undoOverflow(game, player) {
  transferTokens(player.tokens, game.supply, game.pendingOverflow.tokens)
  delete game.pendingOverflow
  game.phase = 'action'
}

export function applyTurnTimeout(game) {
  const player = getActivePlayer(game)
  if (!player) return
  const { turnNumber } = game
  const claimedCount = player.claimedNobles.length
  if (game.phase === 'return-tokens') undoOverflow(game, player)
  if (game.phase === 'choose-noble') {
    const [noble] = getEligibleNobles(game, player)
    if (noble) claimNoble(game, player, noble)
  }
  finishTurn(game, player)
  recordAction(game, player, { type: 'timeout' }, {}, turnNumber, claimedCount)
}

export function applyTurnAction(game, userId, action) {
  if (!game) return { ok: false, code: 'NO_ACTIVE_GAME' }
  const player = getActivePlayer(game)
  if (!player) return { ok: false, code: 'MATCH_FINISHED' }
  if (player.userId !== userId) {
    const seated = game.players.some((member) => member.userId === userId)
    return { ok: false, code: seated ? 'NOT_YOUR_TURN' : 'NOT_PLAYER' }
  }
  if (!isRecord(action)) return { ok: false, code: 'INVALID_ACTION' }

  const { turnNumber } = game
  const claimedCount = player.claimedNobles.length
  if (game.phase === 'return-tokens') {
    const pending = game.pendingOverflow
    if (action.type === 'cancel-overflow' && pending) {
      undoOverflow(game, player)
      game.revision++
      return { ok: true }
    }
    if (action.type !== 'return-tokens') return { ok: false, code: 'RETURN_TOKENS_REQUIRED' }
    const returned = tokenCounts(action.tokens)
    const excess = countTokens(player.tokens) - SPLENDOR_TOKEN_LIMIT
    if (!returned || countTokens(returned) !== excess || !hasCounts(player.tokens, returned)) {
      return { ok: false, code: 'INVALID_RETURN' }
    }
    transferTokens(player.tokens, game.supply, returned)
    if (pending) {
      if (pending.reservation) commitReservation(game, player, pending.reservation)
      appendHistory(game, player, pending.type, pending.details, turnNumber)
      delete game.pendingOverflow
    }
    resolveNobleVisit(game, player)
    return recordAction(game, player, action, { tokens: returned }, turnNumber, claimedCount)
  }

  if (game.phase === 'choose-noble') {
    if (action.type !== 'choose-noble') return { ok: false, code: 'NOBLE_CHOICE_REQUIRED' }
    const noble = getEligibleNobles(game, player).find(({ id }) => id === action.nobleId)
    if (!noble) return { ok: false, code: 'NOBLE_UNAVAILABLE' }
    claimNoble(game, player, noble)
    finishTurn(game, player)
    return recordAction(game, player, action, {}, turnNumber, claimedCount)
  }

  if (game.phase !== 'action') return { ok: false, code: 'INVALID_PHASE' }
  const apply = actions.get(action.type)
  if (!apply) return { ok: false, code: 'INVALID_ACTION' }
  const result = apply(game, player, action)
  if (typeof result === 'string') return { ok: false, code: result }

  const { reservation, ...details } = result
  if (countTokens(player.tokens) > SPLENDOR_TOKEN_LIMIT) {
    game.phase = 'return-tokens'
    game.pendingOverflow = { type: action.type, details, tokens: details.tokens ?? { gold: details.gold }, reservation }
    game.revision++
    return { ok: true }
  }
  resolveNobleVisit(game, player)
  return recordAction(game, player, action, details, turnNumber, claimedCount)
}
