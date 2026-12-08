import { SPLENDOR_GEMS, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { completedSplendorMatch, getPrestige } from './results.js'

const gemColors = SPLENDOR_GEMS.filter((gem) => gem !== 'gold')
const tokenLimit = 10
const reservationLimit = 3
const prestigeTarget = 15

export function createTurnPlayer({ userId, username, avatarId }) {
  return {
    userId,
    displayName: username,
    avatarId,
    tokens: Object.fromEntries(SPLENDOR_GEMS.map((gem) => [gem, 0])),
    reservedCards: [],
    purchasedCards: [],
    claimedNobles: [],
  }
}

export function getActivePlayer(game) {
  if (game.phase === 'finished') return null
  return game.players[(game.turnNumber - 1) % game.players.length]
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
    !SPLENDOR_GEMS.includes(gem) || !Number.isSafeInteger(count) || count < 0 || count > tokenLimit,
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
  const isPair = selected.length === 1 && total === 2 && game.supply[selected[0]] >= 4
  const distinctCount = Math.min(3, availableColors(game).length)
  const isDistinct = total > 0 && selected.length === total && total === distinctCount
  if (!isPair && !isDistinct) return 'INVALID_TAKE'

  transferTokens(game.supply, player.tokens, counts)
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

function reserveCard(game, player, { source, tier, cardId }) {
  if (player.reservedCards.length >= reservationLimit) return 'RESERVATION_LIMIT'

  let card
  if (source === 'market' && typeof cardId === 'string') {
    const target = findMarketCard(game, cardId)
    if (!target) return 'CARD_UNAVAILABLE'
    card = target.card
    refillMarket(game, target)
  } else if (source === 'deck' && SPLENDOR_TIERS.includes(tier)) {
    card = game.decks[tier].shift()
    if (!card) return 'CARD_UNAVAILABLE'
  } else {
    return 'INVALID_ACTION'
  }

  player.reservedCards.push(card)
  if (game.supply.gold > 0) transferTokens(game.supply, player.tokens, { gold: 1 })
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
  else player.reservedCards.splice(reservedIndex, 1)
}

function passTurn(game, player) {
  if (availableColors(game).length) return 'LEGAL_ACTION_AVAILABLE'
  const market = Object.values(game.market).flat().filter(Boolean)
  const hasCardToReserve = market.length > 0 || SPLENDOR_TIERS.some((tier) => game.decks[tier].length > 0)
  if (player.reservedCards.length < reservationLimit && hasCardToReserve) {
    return 'LEGAL_ACTION_AVAILABLE'
  }
  const bonuses = getBonuses(player)
  if ([...market, ...player.reservedCards].some((card) =>
    defaultPayment(discountedCost(card, bonuses), player.tokens).gold <= player.tokens.gold,
  )) return 'LEGAL_ACTION_AVAILABLE'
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
  if (game.finalRound === null && getPrestige(player) >= prestigeTarget) {
    game.finalRound = Math.ceil(game.turnNumber / game.players.length)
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

export function applyTurnAction(game, userId, action) {
  if (!game) return { ok: false, code: 'NO_ACTIVE_GAME' }
  const player = getActivePlayer(game)
  if (!player) return { ok: false, code: 'MATCH_FINISHED' }
  if (player.userId !== userId) {
    const seated = game.players.some((member) => member.userId === userId)
    return { ok: false, code: seated ? 'NOT_YOUR_TURN' : 'NOT_PLAYER' }
  }
  if (!isRecord(action)) return { ok: false, code: 'INVALID_ACTION' }

  if (game.phase === 'return-tokens') {
    if (action.type !== 'return-tokens') return { ok: false, code: 'RETURN_TOKENS_REQUIRED' }
    const returned = tokenCounts(action.tokens)
    const excess = countTokens(player.tokens) - tokenLimit
    if (!returned || countTokens(returned) !== excess || !hasCounts(player.tokens, returned)) {
      return { ok: false, code: 'INVALID_RETURN' }
    }
    transferTokens(player.tokens, game.supply, returned)
    resolveNobleVisit(game, player)
    return { ok: true }
  }

  if (game.phase === 'choose-noble') {
    if (action.type !== 'choose-noble') return { ok: false, code: 'NOBLE_CHOICE_REQUIRED' }
    const noble = getEligibleNobles(game, player).find(({ id }) => id === action.nobleId)
    if (!noble) return { ok: false, code: 'NOBLE_UNAVAILABLE' }
    claimNoble(game, player, noble)
    finishTurn(game, player)
    return { ok: true }
  }

  if (game.phase !== 'action') return { ok: false, code: 'INVALID_PHASE' }
  const apply = actions.get(action.type)
  if (!apply) return { ok: false, code: 'INVALID_ACTION' }
  const code = apply(game, player, action)
  if (code) return { ok: false, code }

  if (countTokens(player.tokens) > tokenLimit) game.phase = 'return-tokens'
  else resolveNobleVisit(game, player)
  return { ok: true }
}
