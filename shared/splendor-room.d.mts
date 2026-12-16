import type { SplendorGem } from './splendor-match'

export const SPLENDOR_START_EVENT: 'game:start'
export const SPLENDOR_TIERS: readonly [3, 2, 1]
export const SPLENDOR_GEMS: readonly ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx', 'gold']
export const SPLENDOR_NOBLES: readonly [
  'catherine', 'elisabeth', 'isabella', 'machiavelli', 'suleiman', 'anne', 'charles', 'francis', 'henry', 'mary',
]
export const SPLENDOR_MARKET_SIZE: 4
export const SPLENDOR_MAX_NOBLES: 5
export const SPLENDOR_TOKEN_LIMIT: 10
export const SPLENDOR_MAX_SCORES: readonly [15, 20, 25]
export const SPLENDOR_DEFAULT_MAX_SCORE: typeof SPLENDOR_MAX_SCORES[0]
export const SPLENDOR_PACES: readonly ['chill', 'slow', 'fast']
export const SPLENDOR_TURN_SECONDS: Readonly<{ slow: 90; fast: 45 }>
export const SPLENDOR_NOBLE_SECONDS: 15

export type SplendorMaxScore = typeof SPLENDOR_MAX_SCORES[number]
export type SplendorTier = typeof SPLENDOR_TIERS[number]
export type SplendorToken = typeof SPLENDOR_GEMS[number]
export type SplendorNobleId = typeof SPLENDOR_NOBLES[number]
export type SplendorCardReference = { tier: SplendorTier; bonus: SplendorGem; number: number }
export type SplendorBoardState = {
  startedAt: number
  firstPlayerId: string
  firstPlayerName: string
  nobles: SplendorNobleId[]
  market: Record<SplendorTier, SplendorCardReference[]>
  remaining: Record<SplendorTier, number>
  supply: Record<SplendorToken, number>
}
