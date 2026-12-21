import type { Card } from './cards'

export type CardLocation = 'hand' | 'draw' | 'discard' | 'reveal' | `seat-${number}`
export type CardMotion = {
  from: CardLocation
  to: CardLocation
} & ({ card?: Card; cue?: 'deal' | 'kitten' | 'defused' | 'exploded' }
  | { card: Card; cue: 'taken'; recipientName: string })

export function motionDuration(step: CardMotion) {
  return step.cue === 'taken' ? 1550 : step.cue === 'deal' ? 85 : step.cue === 'kitten' ? 650 : step.cue === 'exploded' ? 440 : 245
}

export function motionBatchDuration(steps: CardMotion[]) {
  return steps.reduce((duration, step) => duration + motionDuration(step), 0)
}
