export const CODENAMES_GAME_ID: 'codenames'
export const CODENAMES_PLAYER_COUNTS: readonly [4, 5, 6, 7, 8]
export const CODENAMES_FIRST_TURNS: readonly ['red-first', 'blue-first', 'randomized']
export type CodenamesFirstTurn = (typeof CODENAMES_FIRST_TURNS)[number]
export const CODENAMES_WORD_LANGUAGES: readonly ['en', 'ko']
export type CodenamesWordLanguage = (typeof CODENAMES_WORD_LANGUAGES)[number]
export const CODENAMES_TEAMS: readonly ['red', 'blue']
export type CodenamesTeam = (typeof CODENAMES_TEAMS)[number]
export const CODENAMES_WAITING_EVENT: 'codenames:waiting'
export const CODENAMES_STARTED_EVENT: 'codenames:started'
export type CodenamesWaitingAction =
  | { action: 'team'; team: CodenamesTeam | 'random' | null }
  | { action: 'volunteer'; wantsSpymaster: boolean }
  | { action: 'ready'; isReady: boolean }
  | { action: 'start' }
export function codenamesTeamCapacity(maxPlayers: number): number
export function codenamesAutomatedTeam(
  players: readonly { team: CodenamesTeam | null }[],
  duetTestEnabled?: boolean,
): CodenamesTeam | null
export function codenamesStartIssue(
  players: readonly { userId: string; team: CodenamesTeam | null; isReady: boolean; isConnected: boolean }[],
  maxPlayers: number,
  hostUserId: string,
  duetTestEnabled?: boolean,
): 'TEAMS_UNASSIGNED' | 'TEAMS_INVALID' | 'PLAYERS_NOT_READY' | null
export const CODENAMES_PACES: readonly ['chill', 'timed']
export const CODENAMES_TIME_SECONDS: Readonly<{ preparation: 60; 'clue-giving': 120; voting: 45 }>
