import { EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS, EXPLODING_KITTENS_CARD_REVEAL_MOTION } from '../../../../shared/exploding-kittens-game.mjs'
import type { Card } from './cards'

export type CardLocation = 'hand' | 'draw' | 'discard' | 'reveal' | `seat-${number}`
export type CardMotion = {
  from: CardLocation
  to: CardLocation
  delayMs?: number
} & ({ card?: Card; cue?: 'deal' | 'drawn' | 'kitten' | 'defused' | 'insert' | 'exploded' }
  | { card: Card; cue: 'transfer' | 'receive' | 'retrieve'; playerName: string }
  | { card?: never; cue: 'public-transfer' })

export function motionDuration(step: CardMotion) {
  switch (step.cue) {
    case 'deal': return 500
    case 'kitten': return 1100
    case 'retrieve':
    case 'receive':
    case 'transfer': return EXPLODING_KITTENS_CARD_REVEAL_MOTION[step.cue]
    case 'public-transfer': return EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS
    case 'defused': return 550
    case 'insert': return 580
    case 'exploded': return 700
    default: return 520
  }
}

export function motionBatchDuration(moves: CardMotion[]) {
  return moves.reduce((longest, move) => Math.max(longest, motionDuration(move) + (move.delayMs ?? 0)), 0)
}
