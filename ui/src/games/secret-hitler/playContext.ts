import { useOutletContext } from 'react-router'
import type { Socket } from 'socket.io-client'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { SecretHitlerFirstPresident, SecretHitlerStartIssue } from '../../../../shared/secret-hitler-room.mjs'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { LobbyRoom } from '../../realtime/useRoomLobby'

type Member = RoomMemberIdentity & { isIdle?: boolean }

export type SecretHitlerRoomDetail = LobbyRoom<SecretHitlerFirstPresident> & {
  inviteToken?: string
  spectatorCanSeeRoles?: boolean
  startIssue: SecretHitlerStartIssue | null
  reviewingUserIds: string[]
  testBotsEnabled?: boolean
  botStartIssue?: SecretHitlerStartIssue | null
  players: (Member & { isConnected: boolean; isReady: boolean })[]
  spectators: Member[]
}

export function useSecretHitlerPlay() {
  return useOutletContext<{ socket: Socket; user: SessionUser; language: Language; connection: GameConnection }>()
}
