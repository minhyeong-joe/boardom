import type { MatchStanding } from './match-history'
import type { SplendorCard, SplendorNobleTile } from './splendor-game.mjs'
import type { SPLENDOR_PACES, SplendorMaxScore } from './splendor-room.mjs'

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
  purchasedCards: (SplendorDevelopment | SplendorCard)[]
  claimedNobles: (SplendorNoble | SplendorNobleTile)[]
}

/** Public data from each player's tableau once the final round is complete. */
export interface SplendorFinalState {
  matchId: string
  maxScore?: SplendorMaxScore
  pace?: typeof SPLENDOR_PACES[number]
  players: { userId: string; displayName: string; avatarId?: string; purchasedCards: SplendorCard[]; claimedNobles: SplendorNobleTile[] }[]
}

export type SplendorStanding = MatchStanding<SplendorTableau & { prestigePoints: number }>
