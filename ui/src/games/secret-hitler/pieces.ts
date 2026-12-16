import { SECRET_HITLER_FASCIST_TRACKS, type SecretHitlerBoard } from '../../../../shared/secret-hitler-game.mjs'

export type FascistBoardSize = SecretHitlerBoard
export const fascistBoardSizes = Object.keys(SECRET_HITLER_FASCIST_TRACKS) as FascistBoardSize[]
export const fascistPolicyEffects = SECRET_HITLER_FASCIST_TRACKS

export type Identity = { role: 'liberal'; portrait: 1 | 2 | 3 | 4 | 5 | 6 }
  | { role: 'fascist'; portrait: 1 | 2 | 3 }
  | { role: 'hitler' }

export function identityFor(role: Identity['role'], index: number): Identity {
  if (role === 'hitler') return { role }
  if (role === 'fascist') return { role, portrait: ([1, 2, 3] as const)[index % 3] }
  return { role, portrait: ([1, 2, 3, 4, 5, 6] as const)[index % 6] }
}
