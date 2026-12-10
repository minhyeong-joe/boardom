export const CODENAMES_GAME_ID: 'codenames'
export const CODENAMES_PLAYER_COUNTS: readonly [4, 5, 6, 7, 8]
export const CODENAMES_FIRST_TURNS: readonly ['red-first', 'blue-first', 'randomized']
export type CodenamesFirstTurn = (typeof CODENAMES_FIRST_TURNS)[number]
