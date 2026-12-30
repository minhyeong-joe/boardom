import type { RoomMemberIdentity } from './room-member.js'
import type { CoupGameState } from './coup-game.mjs'

type CoupResultPlayer = NonNullable<CoupGameState['result']>['players'][number]
export type CoupStats = CoupResultPlayer['stats']
export type CoupHistoryDetails = CoupStats & Partial<Pick<CoupResultPlayer, 'coins' | 'influence'>>
import type { CodenamesEndReason, CodenamesRole } from './codenames-game.mjs'
import type { CodenamesTeam } from './codenames-room.mjs'
import type { SecretHitlerRole } from './secret-hitler-game.mjs'
import type { SplendorMaxScore } from './splendor-room.mjs'

export type MatchOutcome =
  | { rank: number; status?: undefined }
  | { rank?: undefined; status: 'forfeited' | 'abandoned' }

export type MatchRow = MatchOutcome & {
  id: string
  gameId: string
  completedAt: string
  endReason?: CodenamesEndReason
  maxScore?: SplendorMaxScore
}

export interface MatchHistoryStats {
  gamesPlayed: number
  topGames?: { gameId: string; gamesPlayed: number }[]
  ranks?: { rank: number; gamesPlayed: number }[]
  averageBluffs?: number
  averageSuccessfulBluffs?: number
  averageChallenges?: number
  averageSuccessfulChallenges?: number
  averageRank?: number | null
  averageScore?: number | null
  maxScore?: number | null
  averagePrestige?: number | null
  maxPrestige?: number | null
  winsAsSpymaster?: number
  winsAsOperative?: number
  winsAsLiberal?: number
  winsAsFascist?: number
}

export interface MatchHistoryResult {
  matches: MatchRow[]
  stats: MatchHistoryStats
  player?: RoomMemberIdentity
}

export type MatchStanding<Details = unknown> = MatchOutcome & {
  displayName?: string
  avatarId?: string
  isHistoryPlayer?: true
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

export type SecretHitlerStanding = MatchStanding<{ role: SecretHitlerRole }>
