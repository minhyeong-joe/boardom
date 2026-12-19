import { useOutletContext } from 'react-router'
import type { Socket } from 'socket.io-client'
import type { CoupFirstPlayerMode, CoupPace } from '../../../../shared/coup-room.mjs'
import type { CoupCommandError } from '../../../../shared/coup-game.mjs'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { LobbyRoom } from '../../realtime/useRoomLobby'

type RoomMember = RoomMemberIdentity & { isIdle?: boolean }

export type CoupRoomDetail = LobbyRoom<CoupFirstPlayerMode> & {
  pace: CoupPace
  inviteToken?: string
  startIssue: CoupCommandError | null
  testBotsEnabled: boolean
  botStartIssue: CoupCommandError | null
  reviewingUserIds: string[]
  players: (RoomMember & { isConnected: boolean; isReady: boolean })[]
  spectators: RoomMember[]
}

export function useCoupPlay() {
  return useOutletContext<{ socket: Socket; user: SessionUser; language: Language; connection: GameConnection }>()
}
