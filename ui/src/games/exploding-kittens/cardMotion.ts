import type { Card } from './cards'

export type CardLocation = 'hand' | 'draw' | 'discard' | 'reveal' | `seat-${number}`
export type CardMotion = {
  from: CardLocation
  to: CardLocation
  card?: Card
  cue?: 'kitten' | 'defused' | 'exploded'
}

export function motionDuration(step: CardMotion) {
  return step.cue === 'kitten' ? 800 : step.cue === 'exploded' ? 440 : 245
}

export function motionBatchDuration(steps: CardMotion[]) {
  return steps.reduce((duration, step) => duration + motionDuration(step), 0)
}
