import { useOutletContext } from 'react-router'
import type { Socket } from 'socket.io-client'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import { CODENAMES_GAME_ID, type CodenamesFirstTurn, type CodenamesTeam, type CodenamesWordLanguage } from '../../../../shared/codenames-room.mjs'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { LobbyRoom } from '../../realtime/useRoomLobby'

export const CODENAMES_LOBBY_PATH = `/${CODENAMES_GAME_ID}/lobby`
export const CODENAMES_ROOM_PATH = `/${CODENAMES_GAME_ID}/game-room`

export type CodenamesRoomPlayer = RoomMemberIdentity & {
  isConnected: boolean
  isReady: boolean
  isIdle?: boolean
  team: CodenamesTeam | null
  wantsSpymaster: boolean
}

export type CodenamesRoomDetail = LobbyRoom<CodenamesFirstTurn> & {
  inviteToken?: string
  duetTestEnabled?: boolean
  wordLanguage?: CodenamesWordLanguage
  spectatorCanSeeRoles?: boolean
  reviewingUserIds?: string[]
  players: CodenamesRoomPlayer[]
  spectators: (RoomMemberIdentity & { isIdle?: boolean })[]
}

export function useCodenamesPlay() {
  return useOutletContext<{
    socket: Socket
    user: SessionUser
    language: Language
    connection: GameConnection
  }>()
}
