import { createContext, useContext } from 'react'
import type { Socket } from 'socket.io-client'
import type { GameConnection } from '../../realtime/useGameConnection'
import type { RoomMemberIdentity } from '../../../../shared/room-member'

export const VALE_GAME_ID = 'vale-of-eternity'
export const VALE_LOBBY_PATH = `/${VALE_GAME_ID}/lobby`
export const VALE_ROOM_PATH = `/${VALE_GAME_ID}/game-room`

export const ValePlayContext = createContext<{
  socket: Socket
  member: RoomMemberIdentity
  connection: GameConnection
} | null>(null)

export function useValePlay() {
  const context = useContext(ValePlayContext)
  if (!context) throw new Error('Vale play routes require a Boardom session')
  return context
}
