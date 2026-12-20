import { randomInt, randomUUID } from 'node:crypto'
import { EXPLODING_KITTENS_CARDS } from '../../../shared/exploding-kittens-game.mjs'
import { EXPLODING_KITTENS_PLAYER_COUNTS } from '../../../shared/exploding-kittens-room.mjs'

export function shuffle(cards, pickIndex) {
  for (let index = cards.length - 1; index > 0; index--) {
    const other = pickIndex(index + 1)
    const card = cards[index]
    cards[index] = cards[other]
    cards[other] = card
  }
  return cards
}

function makeCards(kind, quantity, variants, pickIndex, makeId) {
  const order = quantity < variants ? [pickIndex(variants)] : shuffle(Array.from({ length: variants }, (_, index) => index), pickIndex)
  return Array.from({ length: quantity }, (_, index) => Object.freeze({
    id: makeId(), kind, variantIndex: order[index % order.length],
  }))
}

export function dealPartyPack(playerCount, { pickIndex = randomInt, makeId = randomUUID } = {}) {
  if (!EXPLODING_KITTENS_PLAYER_COUNTS.includes(playerCount)) throw new RangeError('Invalid Party Pack player count')
  const draw = []
  const defuses = []
  for (const [kind, [marked, plain, variants]] of Object.entries(EXPLODING_KITTENS_CARDS)) {
    if (kind === 'kitten') continue
    const quantity = playerCount <= 3 ? marked : playerCount <= 7 ? plain : marked + plain
    const pool = kind === 'defuse' ? defuses : draw
    pool.push(...makeCards(kind, quantity, variants, pickIndex, makeId))
  }
  shuffle(defuses, pickIndex)
  const hands = defuses.splice(0, playerCount).map(card => [card])
  draw.push(...defuses)
  shuffle(draw, pickIndex)
  for (let round = 0; round < 7; round++) {
    for (const hand of hands) hand.push(draw.pop())
  }
  draw.push(...makeCards('kitten', playerCount - 1, EXPLODING_KITTENS_CARDS.kitten[2], pickIndex, makeId))
  return { hands, draw: shuffle(draw, pickIndex) }
}
