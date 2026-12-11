import { useOutletContext } from 'react-router'
import type { Socket } from 'socket.io-client'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { SplendorBoardState, SplendorMaxScore } from '../../../../shared/splendor-room.mjs'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { LobbyRoom } from '../../realtime/useRoomLobby'

export const SPLENDOR_GAME_ID = 'splendor'
export const SPLENDOR_LOBBY_PATH = `/${SPLENDOR_GAME_ID}/lobby`
export const SPLENDOR_ROOM_PATH = `/${SPLENDOR_GAME_ID}/game-room`

export type FirstPlayerMode = 'rotating' | 'randomized' | 'loser-first'
export type SplendorRoomInfo = LobbyRoom<FirstPlayerMode> & { isPublic: boolean; maxScore: SplendorMaxScore }
export type SplendorRoomDetail = SplendorRoomInfo & {
  inviteToken?: string
  board: SplendorBoardState | null
  spectators: (RoomMemberIdentity & { isIdle?: boolean })[]
  players: (RoomMemberIdentity & { isConnected: boolean; isReady: boolean; isIdle?: boolean })[]
}
export type SplendorRoomSettings = {
  name: string
  isPublic: boolean
  password?: string
  firstPlayerMode: FirstPlayerMode
  maxPlayers: number
  maxScore: SplendorMaxScore
  allowSpectators: boolean
}
export type RoomResult<T = object> = ({ ok: true } & T) | { ok: false; code: string; roomId?: string }

export function useSplendorPlay() {
  return useOutletContext<{
    socket: Socket
    user: SessionUser
    language: Language
    connection: GameConnection
  }>()
}
