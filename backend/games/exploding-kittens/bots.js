import { EXPLODING_KITTENS_CATS } from '../../../shared/exploding-kittens-game.mjs'

function pick(options, pickIndex) {
  return options.length ? options[pickIndex(options.length)] : undefined
}

function turnOptions(view) {
  const options = []
  const { choice, hand } = view
  for (const { id, kind } of hand) {
    if (!choice.playableCardIds.includes(id)) continue
    if (kind === 'targeted' || kind === 'favor') {
      for (const targetId of choice.opponentIds) options.push({ type: 'play-card', cardId: id, targetId })
    } else options.push({ type: 'play-card', cardId: id })
  }
  const ferals = hand.filter(card => card.kind === 'feral')
  const variety = EXPLODING_KITTENS_CATS.map(kind => hand.find(card => card.kind === kind))
  if (variety.filter(Boolean).length === 5 || (ferals.length && variety.filter(Boolean).length === 4)) {
    options.push({ type: 'play-combo', combo: 'retrieve', cardIds: variety.map(card => (card ?? ferals[0]).id) })
  }
  for (const kind of EXPLODING_KITTENS_CATS) {
    const matching = [...hand.filter(card => card.kind === kind), ...ferals]
    for (const count of [2, 3]) {
      if (matching.length < count) continue
      const spent = matching.slice(0, count)
      for (const targetId of choice.opponentIds) {
        options.push({
          type: 'play-combo', combo: count === 2 ? 'pair' : 'triple', targetId, cardIds: spent.map(card => card.id),
          ...(spent.some(card => card.kind === 'feral') && { feralAs: kind }),
          ...(count === 3 && { wanted: 'defuse' }),
        })
      }
    }
  }
  return options
}

export function chooseKittensBotAction(view, userId, pickIndex) {
  const { choice, reaction } = view
  if (!choice) return
  switch (choice.type) {
    case 'turn': return pickIndex(100) < 55 ? pick(turnOptions(view), pickIndex) ?? { type: 'draw' } : { type: 'draw' }
    case 'reaction': {
      if (choice.passed) return
      const { play, nopeCount } = reaction
      const helps = nopeCount % 2 ? play.actorId === userId : play.targetId === userId
      const cardId = pick(choice.nopeCardIds, pickIndex)
      return helps && cardId && pickIndex(100) < 75 ? { type: 'nope', cardId } : { type: 'pass' }
    }
    case 'peek': return { type: 'done-peek' }
    case 'reorder': return {
      type: 'reorder', cardIds: [...choice.cards]
        .sort((a, b) => Number(a.kind === 'kitten') - Number(b.kind === 'kitten')).map(card => card.id),
    }
    case 'favor': return {
      type: 'give-favor', cardId: (pick(choice.cards.filter(card => card.kind !== 'defuse'), pickIndex) ?? choice.cards[0]).id,
    }
    case 'retrieve': return {
      type: 'take-discard', cardId: (choice.cards.find(card => card.kind === 'defuse')
        ?? pick(choice.cards.filter(card => card.kind !== 'kitten'), pickIndex) ?? choice.cards[0]).id,
    }
    case 'insert': return { type: 'insert', position: pickIndex(choice.positions) + 1 }
  }
}
