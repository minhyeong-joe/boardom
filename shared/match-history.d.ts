import type { RoomMemberIdentity } from './room-member.js'
import type { CodenamesEndReason, CodenamesRole } from './codenames-game.mjs'
import type { CodenamesTeam } from './codenames-room.mjs'

export type MatchOutcome =
  | { rank: number; status?: undefined }
  | { rank?: undefined; status: 'forfeited' | 'abandoned' }

export type MatchRow = MatchOutcome & {
  id: string
  gameId: string
  completedAt: string
  endReason?: CodenamesEndReason
}

export interface MatchHistoryResult {
  matches: MatchRow[]
  stats: ({ gamesPlayed: number } & Record<string, number | null>) | null
  player?: RoomMemberIdentity
}

export type MatchStanding<Details = unknown> = MatchOutcome & {
  displayName?: string
  avatarId?: string
  details: Details
}

export interface MatchDetail {
  gameId: string
  resultVersion: number
  players: MatchStanding[]
}

export type ValeStanding = MatchStanding<{
  score: number
  color: 'purple' | 'green' | 'black' | 'gray'
  summonedCardIds: number[]
}>

export type CodenamesStanding = MatchStanding<{
  team: CodenamesTeam
  role: CodenamesRole
  winner: CodenamesTeam | null
  endReason: CodenamesEndReason
  remainingAgents?: Record<CodenamesTeam, number>
}>
