import type { CoupPace } from './coup-room.mjs'
import type { RoomMemberIdentity } from './room-member.js'

export const CoupGameEvents: Readonly<{
  START: 'coup:start'
  REQUEST_STATE: 'coup:requestState'
  ACTION: 'coup:action'
  STATE: 'coup:state'
}>

export const COUP_ROLES: readonly ['duke', 'assassin', 'captain', 'ambassador', 'contessa']
export const COUP_FEEDBACK_MS: 1400
export type CoupRole = (typeof COUP_ROLES)[number]
export type CoupBlockRole = Exclude<CoupRole, 'assassin'>
export type CoupTurnAction = 'income' | 'foreign-aid' | 'coup' | 'tax' | 'assassinate' | 'exchange' | 'steal'
export const COUP_ACTIONS: Readonly<Record<CoupTurnAction, Readonly<{
  gain?: number
  cost?: number
  targeted?: true
  role?: CoupRole
  blocks?: readonly CoupBlockRole[]
}>>>
export const COUP_TIME_SECONDS: Readonly<Record<CoupPace, Readonly<{ turn: number; response: number; private: number }>>>

export type CoupChoice =
  | { type: 'declare'; action: 'coup' | 'assassinate' | 'steal'; targetId: string }
  | { type: 'declare'; action: 'income' | 'foreign-aid' | 'tax' | 'exchange' }
  | { type: 'challenge' | 'pass' | 'concede' }
  | { type: 'block'; role: CoupBlockRole }
  | { type: 'prove' | 'reveal'; slot: number }
  | { type: 'finish-exchange'; keep: number[] }

export type CoupGameCommand =
  | { roomId: string; matchId: string; decisionId: number; commandId: string; action: CoupChoice }
  | { roomId: string; matchId: string; action: { type: 'return-to-waiting' } }

export type CoupStartRequest = { roomId: string; fillBots?: boolean }

export type CoupCommandError =
  | 'INVALID_PAYLOAD' | 'NOT_IN_ROOM' | 'NOT_HOST' | 'ROOM_UNAVAILABLE' | 'HOST_NOT_SEATED'
  | 'INVALID_PLAYER_COUNT' | 'PLAYERS_DISCONNECTED' | 'PLAYERS_NOT_READY' | 'NOT_A_PLAYER' | 'TEST_BOTS_DISABLED'
  | 'STALE_MATCH' | 'STALE_DECISION' | 'COMMAND_ID_REUSED' | 'MATCH_FINISHED' | 'TIME_EXPIRED' | 'FEEDBACK_IN_PROGRESS'
  | 'NOT_ELIGIBLE' | 'ALREADY_PASSED' | 'INVALID_ACTION' | 'COUP_REQUIRED' | 'INSUFFICIENT_COINS'
  | 'INVALID_TARGET' | 'INVALID_BLOCK' | 'INVALID_PROOF' | 'INVALID_INFLUENCE' | 'INVALID_EXCHANGE'

export type CoupGameReply<T extends object = Record<never, never>> =
  | ({ ok: true } & T)
  | { ok: false; code: CoupCommandError }

export type CoupAuthorizedChoice =
  | { phase: 'turn'; actions: { action: CoupTurnAction; targetIds?: string[] }[] }
  | { phase: 'action-challenge' | 'block-challenge' }
  | { phase: 'block'; roles: CoupBlockRole[] }
  | { phase: 'proof'; slots: number[] }
  | { phase: 'influence-loss'; slots: number[]; reason: 'challenge' | 'coup' | 'assassinate' }
  | { phase: 'exchange'; keepCount: number; options: { role: CoupRole; slot?: number }[] }

export type CoupInfluence =
  | { kind: 'face-down' }
  | { kind: 'active' | 'revealed'; role: CoupRole }

type EliminationReason = 'influence' | 'departure'
type ActionOutcome = 'resolved' | 'challenged' | 'blocked' | 'no-target' | 'cancelled'
type MatchEndReason = 'last-survivor' | 'aborted'
type Claim = { action: CoupTurnAction; actorId: string; targetId?: string; role?: CoupRole }
type Challenge = { claim: 'action' | 'block'; claimantId: string; challengerId: string; role: CoupRole }

export type CoupHistoryEvent = { id: number; turn: number } & (
  | ({ type: 'declared' } & Claim)
  | ({ type: 'challenged' } & Challenge)
  | { type: 'blocked'; userId: string; role: CoupBlockRole }
  | { type: 'proved' | 'conceded'; userId: string; role: CoupRole; challengerId: string }
  | { type: 'proof-replaced'; userId: string; slot: number }
  | { type: 'block-withdrawn' | 'exchange-drawn' | 'exchange-returned'; userId: string }
  | { type: 'coins'; userId: string; amount: number; fromUserId?: string }
  | { type: 'revealed'; userId: string; slot: number; role: CoupRole; reason: 'departure' | 'challenge' | 'coup' | 'assassinate' }
  | { type: 'eliminated'; userId: string; placement: number; reason: EliminationReason }
  | { type: 'action-ended'; action: CoupTurnAction; actorId: string; targetId?: string; outcome: ActionOutcome }
  | { type: 'finished'; reason: MatchEndReason; winnerId: string | null }
)

export type CoupGameState = {
  roomId: string
  matchId: string
  revision: number
  decisionId: number
  turn: number
  turnOwnerId: string
  firstPlayerId: string
  pace: CoupPace
  phase: CoupAuthorizedChoice['phase'] | 'feedback' | 'finished'
  feedback: { kind: 'declaration' | 'block' | 'challenge' | 'challenge-result' | 'effect'; eventId?: number; endsAt: number } | null
  timer: { id: number; endsAt: number; durationMs: number; remainingMs: number; expired: boolean; ownsClock: boolean } | null
  responderIds: string[]
  hasPassed: boolean
  pending: (Claim & {
    block?: { userId: string; role: CoupBlockRole }
    challenge?: Challenge
    proof?: { userId: string; slot: number; role: CoupRole; eventId: number }
  }) | null
  courtCount: number
  seats: (RoomMemberIdentity & {
    isBot?: true
    coins: number
    eliminated: boolean
    placement?: number
    eliminationReason?: EliminationReason
    influence: [CoupInfluence, CoupInfluence]
  })[]
  choice: CoupAuthorizedChoice | null
  history: CoupHistoryEvent[]
  result: {
    reason: MatchEndReason
    winnerId: string | null
    standings: { userId: string; placement: number; reason?: EliminationReason }[]
    players: {
      userId: string
      coins: number
      influence: [Exclude<CoupInfluence, { kind: 'face-down' }>, Exclude<CoupInfluence, { kind: 'face-down' }>]
      stats: { challenged: number; bluffs: number; successfulBluffs: number; caughtBluffs: number; challenges: number; successfulChallenges: number }
    }[]
  } | null
}

export type CoupStatePayload = { roomId: string; state: CoupGameState | null }
