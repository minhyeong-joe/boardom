export type CoupRole = 'duke' | 'assassin' | 'captain' | 'ambassador' | 'contessa'

export type CoupInfluence =
  | { kind: 'face-down' }
  | { kind: 'active' | 'revealed'; role: CoupRole }

export const coupTurnActions = {
  income: { coins: 1 },
  'foreign-aid': { coins: 2 },
  coup: { coins: -7 },
  tax: { coins: 3, role: 'duke' },
  assassinate: { coins: -3, role: 'assassin' },
  steal: { coins: 2, role: 'captain' },
  exchange: { role: 'ambassador' },
} as const satisfies Record<string, { coins?: number; role?: CoupRole }>

export type CoupTurnAction = keyof typeof coupTurnActions
export type CoupBlockRole = CoupRole & ('duke' | 'contessa' | 'captain' | 'ambassador')

export type CoupPanelChoice =
  | { type: 'declare'; action: CoupTurnAction }
  | { type: 'challenge' }
  | { type: 'block'; role: CoupBlockRole }
  | { type: 'pass' }
