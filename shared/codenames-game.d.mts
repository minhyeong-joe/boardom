import type { CodenamesTeam } from './codenames-room.mjs'

export const CodenamesGameEvents: {
  readonly REQUEST_STATE: 'codenames:requestState'
  readonly ACTION: 'codenames:action'
  readonly STATE: 'codenames:state'
}

export type CodenamesIdentity = CodenamesTeam | 'bystander' | 'assassin'
export type CodenamesChoice = { type: 'tile'; tileId: string } | { type: 'end-turn' }
export type CodenamesAction =
  | { type: 'clue'; turnNumber: number; word: string; number: number }
  | { type: 'select'; roundId: string; choice: CodenamesChoice }
  | { type: 'confirm'; roundId: string }
  | { type: 'return-to-waiting' }
export type CodenamesVote = { userId: string; choice: CodenamesChoice | null; confirmed: boolean }
export type CodenamesEndReason = 'all-agents' | 'assassin' | 'forfeit' | 'aborted'
export type CodenamesClue = { word: string; number: number; userId: string }
export type CodenamesRole = 'spymaster' | 'operative'
export type CodenamesHistoryEntry = { turnNumber: number } & (
  | { type: 'turn'; team: CodenamesTeam }
  | { type: 'clue'; clue: CodenamesClue }
  | { type: 'vote'; roundId: string; votes: CodenamesVote[]; choice: CodenamesChoice }
  | { type: 'reveal'; tileId: string; identity: CodenamesIdentity; automated: boolean }
  | { type: 'end'; winner: CodenamesTeam | null; reason: CodenamesEndReason }
)
export type CodenamesGameView = {
  roomId: string
  matchId: string
  revision: number
  phase: 'clue-giving' | 'voting' | 'revealing' | 'automated-turn' | 'game-over'
  players: { userId: string; displayName: string; avatarId: string; team: CodenamesTeam; role: CodenamesRole }[]
  tiles: { id: string; word: string; identity?: CodenamesIdentity; revealed: boolean }[]
  startingTeam: CodenamesTeam
  currentTeam: CodenamesTeam
  automatedTeam: CodenamesTeam | null
  turnNumber: number
  remainingAgents: Record<CodenamesTeam, number>
  clue: CodenamesClue | null
  guessesRemaining: number
  guessesMadeThisTurn: number
  roundId: string | null
  votes: CodenamesVote[]
  winner: CodenamesTeam | null
  endReason: CodenamesEndReason | null
  history: CodenamesHistoryEntry[]
}
