export const SECRET_HITLER_GAME_ID: 'secret-hitler'
export const SECRET_HITLER_PLAYER_COUNTS: readonly [5, 6, 7, 8, 9, 10]
export const SECRET_HITLER_FIRST_PRESIDENT_MODES: readonly ['randomized', 'rotating']
export const SECRET_HITLER_DEFAULT_FIRST_PRESIDENT: 'randomized'
export const SECRET_HITLER_PACES: readonly ['chill', 'timed']
export const SECRET_HITLER_TIME_SECONDS: Readonly<{
  nomination: 90; election: 30; 'president-discard': 15; 'chancellor-discard': 15;
  'veto-response': 15; 'executive-action': 30;
}>
export type SecretHitlerFirstPresident = typeof SECRET_HITLER_FIRST_PRESIDENT_MODES[number]
export type SecretHitlerStartIssue =
  | 'ROOM_UNAVAILABLE'
  | 'HOST_NOT_SEATED'
  | 'INVALID_PLAYER_COUNT'
  | 'PLAYERS_DISCONNECTED'
  | 'PLAYERS_NOT_READY'
