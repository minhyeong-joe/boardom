export const ExplodingKittensGameEvents = Object.freeze({
  START: 'exploding-kittens:start',
  REQUEST_STATE: 'exploding-kittens:requestState',
  ACTION: 'exploding-kittens:action',
  WATCH_PLAYER: 'exploding-kittens:watchPlayer',
  STATE: 'exploding-kittens:state',
})

// Each entry gives the paw-print count, unmarked count, and supplied artwork count.
// variantIndex addresses the sorted filenames for that title, as in the preview.
export const EXPLODING_KITTENS_CARDS = Object.freeze({
  defuse: Object.freeze([3, 7, 10]),
  attack: Object.freeze([2, 3, 5]),
  targeted: Object.freeze([2, 3, 3]),
  skip: Object.freeze([4, 6, 2]),
  see: Object.freeze([3, 3, 6]),
  alter: Object.freeze([2, 4, 4]),
  shuffle: Object.freeze([2, 4, 6]),
  bottom: Object.freeze([3, 4, 1]),
  favor: Object.freeze([2, 4, 6]),
  nope: Object.freeze([4, 5, 9]),
  beard: Object.freeze([3, 4, 1]),
  cattermelon: Object.freeze([3, 4, 1]),
  potato: Object.freeze([3, 4, 1]),
  rainbow: Object.freeze([3, 4, 1]),
  taco: Object.freeze([3, 4, 1]),
  feral: Object.freeze([2, 4, 1]),
  kitten: Object.freeze([0, 0, 9]),
})

export const EXPLODING_KITTENS_CATS = Object.freeze(['beard', 'cattermelon', 'potato', 'rainbow', 'taco'])

export const EXPLODING_KITTENS_TIMING = Object.freeze({
  chill: Object.freeze({ turnMs: null, reactionMs: 10_000, choiceMs: null }),
  slow: Object.freeze({ turnMs: 45_000, reactionMs: 8_000, choiceMs: 20_000 }),
  fast: Object.freeze({ turnMs: 30_000, reactionMs: 6_000, choiceMs: 12_000 }),
})

export const EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS = 2000
export const EXPLODING_KITTENS_CARD_REVEAL_MOTION = Object.freeze({
  transfer: 600 + EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS + 600,
  receive: EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS + 500,
  retrieve: 600 + EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS + 600,
})

export const EXPLODING_KITTENS_FEEDBACK = Object.freeze({
  deal: 900, reveal: 1200, defuse: 640, insert: 680, explode: 900, finalExplosion: 1000,
  transfer: EXPLODING_KITTENS_CARD_REVEAL_MOTION.transfer + 100,
  retrieve: EXPLODING_KITTENS_CARD_REVEAL_MOTION.retrieve + 100,
})
