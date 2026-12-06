import type { MatchStanding } from './match-history'

export type SplendorGem = 'diamond' | 'sapphire' | 'emerald' | 'ruby' | 'onyx'

export interface SplendorDevelopment {
  bonus: SplendorGem
  tier: 1 | 2 | 3
  prestigePoints: number
}

export interface SplendorNoble {
  requirements: Partial<Record<SplendorGem, number>>
  prestigePoints: number
}

export interface SplendorTableau {
  purchasedCards: SplendorDevelopment[]
  claimedNobles: SplendorNoble[]
}

/** Public data from each player's tableau once the final round is complete. */
export interface SplendorFinalState {
  matchId: string
  players: (SplendorTableau & { userId: string; displayName: string; avatarId?: string })[]
}

export type SplendorStanding = MatchStanding<SplendorTableau & { prestigePoints: number }>
