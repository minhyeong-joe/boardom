import { useOutletContext } from 'react-router'
import type { Socket } from 'socket.io-client'
import type { ExplodingKittensFirstPlayerMode, ExplodingKittensPace } from '../../../../shared/exploding-kittens-room.mjs'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { LobbyRoom } from '../../realtime/useRoomLobby'

type RoomMember = RoomMemberIdentity & { isIdle?: boolean }

export type KittensRoomDetail = LobbyRoom<ExplodingKittensFirstPlayerMode> & {
  pace: ExplodingKittensPace
  inviteToken?: string
  startIssue: string | null
  botStartIssue: string | null
  testBotsEnabled: boolean
  reviewingUserIds: string[]
  players: (RoomMember & { isConnected: boolean; isReady: boolean })[]
  spectators: RoomMember[]
}

export function useKittensPlay() {
  return useOutletContext<{ socket: Socket; user: SessionUser; language: Language; connection: GameConnection }>()
}
