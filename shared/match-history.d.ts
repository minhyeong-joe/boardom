import type { RoomMemberIdentity } from './room-member.js'

export type MatchOutcome =
  | { rank: number; status?: undefined }
  | { rank?: undefined; status: 'forfeited' | 'abandoned' }

export type MatchRow = MatchOutcome & {
  id: string
  gameId: string
  completedAt: string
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
