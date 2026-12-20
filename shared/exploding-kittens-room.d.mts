export const EXPLODING_KITTENS_GAME_ID: 'exploding-kittens'
export const EXPLODING_KITTENS_PLAYER_COUNTS: readonly [2, 3, 4, 5, 6, 7, 8, 9, 10]
export const EXPLODING_KITTENS_FIRST_PLAYER_MODES: readonly ['rotating', 'randomized']
export const EXPLODING_KITTENS_PACES: readonly ['chill', 'slow', 'fast']
export type ExplodingKittensPace = typeof EXPLODING_KITTENS_PACES[number]
export type ExplodingKittensFirstPlayerMode = typeof EXPLODING_KITTENS_FIRST_PLAYER_MODES[number]
