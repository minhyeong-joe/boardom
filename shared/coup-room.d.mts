export const COUP_GAME_ID: 'coup'
export const COUP_PLAYER_COUNTS: readonly [2, 3, 4, 5, 6]
export const COUP_FIRST_PLAYER_MODES: readonly ['rotating', 'randomized']
export type CoupFirstPlayerMode = (typeof COUP_FIRST_PLAYER_MODES)[number]
export const COUP_PACES: readonly ['slow', 'fast']
export type CoupPace = (typeof COUP_PACES)[number]
