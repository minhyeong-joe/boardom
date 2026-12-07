import { useCallback, useEffect, useRef } from 'react'
import type { Socket } from 'socket.io-client'
import { LobbyEvents, RoomEvents } from './roomEvents'

type LobbyCommand = typeof RoomEvents.CREATE | typeof RoomEvents.JOIN | typeof RoomEvents.RESUME

export function useLobbyRoomCommand<Result>(socket: Socket) {
  const pending = useRef(false)

  return useCallback(async (event: LobbyCommand, payload: object, {
    onStart, onResult, onTimeout, onFinish,
  }: {
    onStart?: () => void
    onResult: (result: Result) => void
    onTimeout: () => void
    onFinish?: () => void
  }) => {
    if (!socket.connected || pending.current) return
    pending.current = true
    onStart?.()

    try {
      const result: Result = await socket.timeout(5_000).emitWithAck(event, payload)
      onResult(result)
    } catch {
      onTimeout()
    } finally {
      pending.current = false
      onFinish?.()
    }
  }, [socket])
}

export function refreshLobbyRooms(socket: Socket) {
  if (socket.connected) socket.emit(LobbyEvents.GET_ROOMS)
}

export function useAutoResumeRoom(roomId: string | undefined, shouldResume: boolean, resume: (roomId: string) => void) {
  const attempted = useRef(false)

  useEffect(() => {
    if (!roomId || !shouldResume || attempted.current) return
    attempted.current = true
    resume(roomId)
  }, [roomId, shouldResume, resume])
}
