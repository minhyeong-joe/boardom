import { COUP_ACTIONS } from '../../../shared/coup-game.mjs'

const roleValue = { duke: 5, captain: 4, assassin: 3, contessa: 2, ambassador: 2 }

export function coupBotDelay(phase, pace, pickIndex) {
  if (phase === 'turn') return 1800 + pickIndex(3101)
  if (phase === 'proof' || phase === 'influence-loss' || phase === 'exchange') return 1250 + pickIndex(2401)
  return 1150 + pickIndex(pace === 'fast' ? 2851 : 4101)
}

function weightedChoice(options, pickIndex) {
  let roll = pickIndex(options.reduce((total, option) => total + option.weight, 0))
  for (const option of options) {
    if (roll < option.weight) return option
    roll -= option.weight
  }
}

const activeCards = (seat) => seat.influence.filter(({ kind }) => kind !== 'revealed')

function chooseTurn(view, me, roles, pickIndex) {
  const weights = {
    income: 18, 'foreign-aid': 12, coup: me.coins >= 9 ? 80 : 52,
    tax: roles.has('duke') ? 65 : 13,
    assassinate: roles.has('assassin') ? 64 : 8,
    steal: roles.has('captain') ? 54 : 10,
    exchange: roles.has('ambassador') ? 24 : 4,
  }
  const { action, targetIds } = weightedChoice(view.choice.actions.map((option) => ({
    ...option, weight: weights[option.action],
  })), pickIndex)
  if (!targetIds) return { type: 'declare', action }
  const { targetId } = weightedChoice(view.seats.filter(({ userId }) => targetIds.includes(userId)).map((seat) => ({
    targetId: seat.userId,
    weight: action === 'steal' ? 3 + 4 * Math.min(seat.coins, 2) + Math.min(seat.coins, 7)
      : 4 + Math.min(seat.coins, 10) + (activeCards(seat).length === 1 ? 6 : 0),
  })), pickIndex)
  return { type: 'declare', action, targetId }
}

function chooseBlock(view, me, roles, pickIndex) {
  const { action, actorId, targetId } = view.pending
  if (!targetId) {
    const actor = view.seats.find(({ userId }) => userId === actorId)
    // An untargeted block is worth the risk only when it restrains a rival nearing Coup.
    const personalThreat = actor.coins + COUP_ACTIONS[action].gain >= 7 && actor.coins >= me.coins &&
      activeCards(actor).length >= activeCards(me).length
    return personalThreat && roles.has('duke') && pickIndex(100) < 75
      ? { type: 'block', role: 'duke' } : { type: 'pass' }
  }
  if (targetId !== me.userId) return { type: 'pass' }
  const matching = view.choice.roles.filter((role) => roles.has(role))
  if (matching.length && pickIndex(100) < 92) return { type: 'block', role: matching[pickIndex(matching.length)] }
  if (!matching.length && pickIndex(100) < (action === 'assassinate' && activeCards(me).length === 1 ? 65 : 9)) {
    return { type: 'block', role: view.choice.roles[pickIndex(view.choice.roles.length)] }
  }
  return { type: 'pass' }
}

function chooseChallenge(view, me, pickIndex) {
  const { pending } = view
  const blocking = view.choice.phase === 'block-challenge'
  // A bot contests a block against its own action, or a claim that threatens it directly.
  if (blocking && pending.actorId !== me.userId) return { type: 'pass' }
  const actor = view.seats.find(({ userId }) => userId === pending.actorId)
  const threatened = pending.targetId === me.userId || (pending.action === 'tax' && actor.coins >= me.coins && actor.coins + 3 >= 7)
  if (!blocking && !threatened) return { type: 'pass' }
  const { userId: claimantId, role } = blocking ? pending.block : { userId: pending.actorId, role: pending.role }
  const known = view.seats.flatMap((seat) => seat.influence.filter((card) =>
    card.role === role && (card.kind === 'revealed' || seat.userId === me.userId)))
  if (known.length === 3) return { type: 'challenge' }
  const claimant = view.seats.find(({ userId }) => userId === claimantId)
  const finalInfluence = activeCards(me).length === 1
  const stakes = pending.action === 'assassinate' ? (finalInfluence && !blocking ? 45 : 20) : 9
  const odds = stakes + known.length * 11 - (finalInfluence && (blocking || pending.action !== 'assassinate') ? 9 : 0)
    - (activeCards(claimant).length === 2 ? 5 : 0)
  return pickIndex(100) < odds ? { type: 'challenge' } : { type: 'pass' }
}

export function chooseCoupBotAction(view, userId, pickIndex) {
  const me = view.seats.find((seat) => seat.userId === userId)
  const myCards = activeCards(me)
  const roles = new Set(myCards.map(({ role }) => role))
  const { choice } = view
  switch (choice.phase) {
    case 'turn': return chooseTurn(view, me, roles, pickIndex)
    case 'block': return chooseBlock(view, me, roles, pickIndex)
    case 'action-challenge':
    case 'block-challenge': return chooseChallenge(view, me, pickIndex)
    case 'proof': return choice.slots.length ? { type: 'prove', slot: choice.slots[0] } : { type: 'concede' }
    case 'influence-loss': {
      const slot = [...choice.slots].sort((a, b) => roleValue[me.influence[a].role] - roleValue[me.influence[b].role])[0]
      return { type: 'reveal', slot }
    }
    case 'exchange': {
      const options = choice.options.map(({ role }, index) => ({ role, index, value: roleValue[role] * 5 + pickIndex(5) }))
      options.sort((a, b) => b.value - a.value)
      const [best, next] = options
      const other = options.find(({ role }) => role !== best.role) ?? next
      return { type: 'finish-exchange', keep: choice.keepCount === 1 ? [best.index] : [best.index, other.index] }
    }
  }
}
