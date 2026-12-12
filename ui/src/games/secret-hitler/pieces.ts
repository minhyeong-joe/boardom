import { SECRET_HITLER_FASCIST_TRACKS, type SecretHitlerBoard } from '../../../../shared/secret-hitler-game.mjs'

export type FascistBoardSize = SecretHitlerBoard
export const fascistBoardSizes = Object.keys(SECRET_HITLER_FASCIST_TRACKS) as FascistBoardSize[]
export const fascistPolicyEffects = SECRET_HITLER_FASCIST_TRACKS
