import type { MatchStanding } from './match-history'
import type { SplendorDevelopment, SplendorGem, SplendorNoble } from './splendor-match'
import type { SplendorCardReference, SplendorMaxScore, SplendorNobleId, SplendorTier, SplendorToken } from './splendor-room.mjs'

export const SplendorGameEvents: Readonly<{
  REQUEST_STATE: 'game:request-state'
  STATE: 'game:state'
  ACTION: 'game:action'
  ENDED: 'game:ended'
}>

type TokenCounts = Partial<Record<SplendorToken, number>>
type PurchaseSource = 'market' | 'reserved'
export type SplendorAction =
  | { type: 'take-tokens' | 'return-tokens'; tokens: TokenCounts }
  | { type: 'cancel-overflow' }
  | { type: 'reserve-card'; source: 'market'; cardId: string }
  | { type: 'reserve-card'; source: 'deck'; tier: SplendorTier }
  | { type: 'purchase-card'; source: PurchaseSource; cardId: string; payment?: TokenCounts }
  | { type: 'choose-noble'; nobleId: SplendorNobleId }
  | { type: 'pass' }

export type SplendorActionRequest = {
  roomId: string
  matchId: string
  /** Use the revision of the most recent snapshot. A stale request never applies its action. */
  revision: number
  action: SplendorAction
}

export type SplendorActionError =
  | 'INVALID_PAYLOAD' | 'NOT_IN_ROOM' | 'NO_ACTIVE_GAME' | 'STALE_STATE' | 'NOT_PLAYER'
  | 'NOT_YOUR_TURN' | 'MATCH_FINISHED' | 'INVALID_PHASE' | 'INVALID_ACTION'
  | 'INVALID_TAKE' | 'RESERVATION_LIMIT' | 'CARD_UNAVAILABLE' | 'INVALID_PAYMENT'
  | 'RETURN_TOKENS_REQUIRED' | 'INVALID_RETURN' | 'NOBLE_CHOICE_REQUIRED'
  | 'NOBLE_UNAVAILABLE' | 'LEGAL_ACTION_AVAILABLE' | 'TURN_EXPIRED'

export type SplendorCard = SplendorCardReference & SplendorDevelopment & {
  id: string
  cost: Partial<Record<SplendorGem, number>>
}
export type SplendorNobleTile = SplendorNoble & { id: SplendorNobleId }
export type SplendorPublicReservation = { card: SplendorCard; tier?: never } | { tier: SplendorTier; card?: never }
export type SplendorOwnedReservation = SplendorCard & { hidden: boolean }
export type SplendorGameStanding = MatchStanding<{
  prestigePoints: number
  purchasedCards: SplendorCard[]
  claimedNobles: SplendorNobleTile[]
}>

type TurnOptions =
  | {
    type: 'action'
    take: { distinctCount: number; colors: SplendorGem[]; pairColors: SplendorGem[] }
    reserve: { marketCardIds: string[]; deckTiers: SplendorTier[] }
    purchase: { source: PurchaseSource; cardId: string; cost: Record<SplendorGem, number>; payment: TokenCounts }[]
    canPass: boolean
  }
  | { type: 'return-tokens'; count: number; canCancel: boolean }
  | { type: 'choose-noble'; nobleIds: SplendorNobleId[] }

export type SplendorHistoryEntry = {
  revision: number
  turnNumber: number
  round: number
  userId: string
  claimedNobleId?: SplendorNobleId
  claimedNoble?: SplendorNobleTile
} & (
  | { type: 'take-tokens' | 'return-tokens'; tokens: TokenCounts }
  | { type: 'reserve-card'; source: 'market'; tier: SplendorTier; card: SplendorCard; gold: 0 | 1 }
  | { type: 'reserve-card'; source: 'deck'; tier: SplendorTier; gold: 0 | 1 }
  | { type: 'purchase-card'; source: PurchaseSource; cardId: string; card: SplendorCard; payment: TokenCounts }
  | { type: 'choose-noble'; claimedNobleId: SplendorNobleId; claimedNoble: SplendorNobleTile }
  | { type: 'pass' | 'timeout' }
)

export type SplendorGameState = {
  seatUserIds?: string[]
  roomId: string
  matchId: string
  revision: number
  startedAt: number
  firstPlayerId: string
  activePlayerId: string | null
  turnNumber: number
  round: number
  maxScore: SplendorMaxScore
  phase: 'action' | 'return-tokens' | 'choose-noble' | 'finished'
  finalRound: number | null
  timer?: { kind: 'turn' | 'noble'; endsAt: number; durationMs: number; remainingMs: number }
  market: Record<SplendorTier, (SplendorCard | null)[]>
  remaining: Record<SplendorTier, number>
  supply: Record<SplendorToken, number>
  nobles: SplendorNobleTile[]
  players: {
    userId: string
    tokens: Record<SplendorToken, number>
    purchasedCards: SplendorCard[]
    claimedNobles: SplendorNobleTile[]
    bonuses: Record<SplendorGem, number>
    prestigePoints: number
    reservedCount: number
    /** A blind reservation exposes only which tier was drawn. */
    reservations: SplendorPublicReservation[]
  }[]
  history: SplendorHistoryEntry[]
  /** Null for spectators. Turn options are only sent to the active player. */
  you: {
    userId: string
    reservedCards: SplendorOwnedReservation[]
    /** Affordable with the current inventory, even outside this player's turn. */
    affordableMarketCardIds: string[]
    affordableReservedCardIds: string[]
    turnOptions: TurnOptions | null
  } | null
  finalStandings?: SplendorGameStanding[]
}

export type SplendorGameEnded = {
  roomId: string
  matchId: string
  reason: 'player_left' | 'ended_early' | 'session_expired'
  username?: string
  finalStandings?: SplendorGameStanding[]
}

/** Clients receive state on start, after an action, and when joining or resuming an active room. */
export interface SplendorServerGameEvents {
  /** A normal finish sends a finished snapshot before the room returns to waiting. */
  'game:state': (state: SplendorGameState) => void
  /** Interruptions send an ended event. */
  'game:ended': (ended: SplendorGameEnded) => void
}

type Ack<T, Code extends string> = (result: ({ ok: true } & T) | { ok: false; code: Code }) => void

export interface SplendorClientGameEvents {
  'game:request-state': (
    request: { roomId: string },
    reply: Ack<{ state: SplendorGameState | null }, 'NOT_IN_ROOM' | 'INVALID_PAYLOAD'>,
  ) => void
  'game:action': (
    request: SplendorActionRequest,
    reply: Ack<{ matchId: string; revision: number }, SplendorActionError>,
  ) => void
}
