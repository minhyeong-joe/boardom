import type { SecretHitlerStartIssue } from './secret-hitler-room.mjs'

export const SecretHitlerGameEvents: {
  readonly START: 'secret-hitler:start'
  readonly REQUEST_STATE: 'secret-hitler:requestState'
  readonly ACTION: 'secret-hitler:action'
  readonly STATE: 'secret-hitler:state'
}

export type SecretHitlerParty = 'liberal' | 'fascist'
export type SecretHitlerRole = SecretHitlerParty | 'hitler'
export type SecretHitlerBallot = 'ja' | 'nein'
export type SecretHitlerPower = 'policy-peek' | 'investigate-loyalty' | 'special-election' | 'execution'
export const SECRET_HITLER_EXECUTIVE_FEEDBACK_MS: Readonly<Record<SecretHitlerPower, number>>
export const SECRET_HITLER_ROUND_FEEDBACK_MS: Readonly<Record<'election' | 'policy-handoff' | 'policy' | 'veto-request' | 'veto-response', number>>
export type SecretHitlerBoard = '5-6' | '7-8' | '9-10'
export const SECRET_HITLER_STARTING_POLICIES: Readonly<{ liberal: 6; fascist: 11 }>
export function secretHitlerBoardForPlayerCount(count: number): SecretHitlerBoard
export function secretHitlerRoleCounts(playerCount: number): Record<SecretHitlerRole, number>
export type SecretHitlerTrackEffect = SecretHitlerPower | 'none' | 'execution-and-veto' | 'victory'
export const SECRET_HITLER_FASCIST_TRACKS: Readonly<Record<SecretHitlerBoard, readonly SecretHitlerTrackEffect[]>>
export type SecretHitlerPhase = 'nomination' | 'election' | 'president-discard' | 'chancellor-discard'
  | 'veto-response' | 'executive-action' | 'executive-feedback' | 'round-feedback' | 'game-over'

export type SecretHitlerAction =
  | { type: 'nominate'; targetUserId: string }
  | { type: 'vote'; vote: SecretHitlerBallot }
  | { type: 'discard'; policyId: string }
  | { type: 'enact'; policyId: string }
  | { type: 'request-veto' }
  | { type: 'respond-to-veto'; accept: boolean }
  | { type: 'use-power'; targetUserId?: string }

export type SecretHitlerActionRequest = { roomId: string; matchId: string } & (
  | { decisionId: number; action: SecretHitlerAction }
  | { action: { type: 'return-to-waiting' } }
)

type PolicyTile = { id: string; party: SecretHitlerParty }
type Government = { presidentId: string; chancellorId: string }
type Result =
  | { winner: SecretHitlerParty; reason: 'policy-track' }
  | { winner: 'fascist'; reason: 'hitler-elected'; targetUserId: string }
  | { winner: 'liberal'; reason: 'hitler-executed'; targetUserId: string }
  | { winner: null; reason: 'forfeit' | 'aborted' }

export type SecretHitlerHistoryEntry = { id: number; round: number } & (
  | { type: 'nomination'; presidentId: string; special: boolean }
  | { type: 'candidate'; chancellorId: string }
  | { type: 'ballot-cast'; userId: string }
  | ({ type: 'election'; elected: boolean; ballots: { userId: string; vote: SecretHitlerBallot }[]; hitlerCheck: 'hitler' | 'not-hitler' | null } & Government)
  | { type: 'tracker'; value: 1 | 2 | 3; source: 'rejected' | 'veto' }
  | { type: 'policy-deal'; presidentId: string }
  | ({ type: 'policy-handoff' } & Government)
  | { type: 'policy'; party: SecretHitlerParty; slot: number; source: 'government' | 'chaos' }
  | { type: 'deck-replenished'; deckCount: number }
  | { type: 'power-earned' | 'power-used'; power: SecretHitlerPower; presidentId: string; targetUserId?: string }
  | { type: 'veto-request' }
  | { type: 'veto-response'; accepted: boolean }
  | ({ type: 'end' } & Result)
)

export type SecretHitlerPrivateHistoryEntry = { id: number; round: number } & (
  | { type: 'policy-peek' | 'policy-hand'; policies: SecretHitlerParty[] }
  | { type: 'policy-discard'; party: SecretHitlerParty }
  | { type: 'investigate-loyalty'; targetUserId: string; party: SecretHitlerParty }
)

export type SecretHitlerDecision =
  | { type: 'nominate'; targetUserIds: string[] }
  | { type: 'vote' }
  | { type: 'discard'; policies: PolicyTile[] }
  | { type: 'enact'; policies: PolicyTile[]; canRequestVeto: boolean }
  | { type: 'respond-to-veto' }
  | { type: 'use-power'; power: 'policy-peek'; policies: SecretHitlerParty[] }
  | { type: 'use-power'; power: Exclude<SecretHitlerPower, 'policy-peek'>; targetUserIds: string[] }

export type SecretHitlerGameView = {
  roomId: string
  matchId: string
  revision: number
  decisionId: number
  phase: SecretHitlerPhase
  timer?: { endsAt: number; durationMs: number; remainingMs: number }
  round: number
  board: SecretHitlerBoard
  seats: { userId: string; displayName: string; avatarId?: string; alive: boolean; isBot?: true }[]
  presidentId: string
  chancellorId: string | null
  specialElectionCallerId: string | null
  lastGovernment: Government | null
  eligibleChancellorIds: string[]
  termLimitedChancellorIds: string[]
  electionTracker: 0 | 1 | 2
  policies: Record<SecretHitlerParty, number>
  vetoUnlocked: boolean
  votedUserIds: string[]
  deckCount: number
  discardCount: number
  handCount: number
  power: SecretHitlerPower | null
  result: Result | null
  revealedRoles?: { userId: string; role: SecretHitlerRole }[]
  history: SecretHitlerHistoryEntry[]
  canRequestEndEarly: boolean
  private: {
    role: SecretHitlerRole
    party: SecretHitlerParty
    knownRoles: { userId: string; role: SecretHitlerRole }[]
    vote: SecretHitlerBallot | null
    pendingVetoHand: PolicyTile[] | null
    decision: SecretHitlerDecision | null
    history: SecretHitlerPrivateHistoryEntry[]
  } | null
}

export type SecretHitlerStatePayload = { roomId: string; state: SecretHitlerGameView | null }

type RequestError = { ok: false; code: 'INVALID_PAYLOAD' | 'NOT_IN_ROOM' }
export type SecretHitlerStartResult = { ok: true; matchId: string }
  | RequestError | { ok: false; code: 'NOT_HOST' | 'TEST_BOTS_DISABLED' | SecretHitlerStartIssue }
export type SecretHitlerStateResult = ({ ok: true } & SecretHitlerStatePayload) | RequestError
export type SecretHitlerActionResult = { ok: true; revision?: number } | RequestError | {
  ok: false
  code: 'STALE_MATCH' | 'STALE_DECISION' | 'NOT_A_PLAYER' | 'NOT_A_LIVING_PLAYER'
    | 'ACTION_UNAVAILABLE' | 'INVALID_TARGET' | 'INVALID_POLICY' | 'TIME_EXPIRED'
}

export interface SecretHitlerClientEvents {
  [SecretHitlerGameEvents.START]: (payload: { roomId: string; fillBots?: boolean }, reply: (result: SecretHitlerStartResult) => void) => void
  [SecretHitlerGameEvents.REQUEST_STATE]: (payload: { roomId: string }, reply: (result: SecretHitlerStateResult) => void) => void
  [SecretHitlerGameEvents.ACTION]: (payload: SecretHitlerActionRequest, reply: (result: SecretHitlerActionResult) => void) => void
}

export interface SecretHitlerServerEvents {
  [SecretHitlerGameEvents.STATE]: (payload: SecretHitlerStatePayload) => void
}
