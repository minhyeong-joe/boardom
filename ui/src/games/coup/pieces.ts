import type { CoupAuthorizedChoice, CoupBlockRole, CoupRole, CoupTurnAction } from '../../../../shared/coup-game.mjs'
export type { CoupBlockRole, CoupInfluence, CoupRole, CoupTurnAction } from '../../../../shared/coup-game.mjs'

export const coupTurnActions = {
  income: { coins: 1 },
  'foreign-aid': { coins: 2 },
  coup: { coins: -7 },
  tax: { coins: 3, role: 'duke' },
  assassinate: { coins: -3, role: 'assassin' },
  steal: { coins: 2, role: 'captain' },
  exchange: { role: 'ambassador' },
} as const satisfies Record<string, { coins?: number; role?: CoupRole }>

export type CoupPanelChoice =
  | { type: 'declare'; action: CoupTurnAction }
  | { type: 'challenge' }
  | { type: 'block'; role: CoupBlockRole }
  | { type: 'pass' }

export function isChallengeInfluenceLoss(choice?: CoupAuthorizedChoice | null) {
  return choice?.phase === 'influence-loss' && choice.reason === 'challenge'
}
