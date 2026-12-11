import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Socket } from 'socket.io-client'
import { toast } from 'sonner'
import { translations, type Language } from '../i18n/translations'
import { LobbyEvents, RoomEvents } from './roomEvents'
import { readRoomInvite } from './roomInvite'
import type { LobbyRoom } from './useRoomLobby'

type LobbyCommand = typeof RoomEvents.CREATE | typeof RoomEvents.JOIN | typeof RoomEvents.RESUME
type RoomEntry = typeof RoomEvents.CREATE | typeof RoomEvents.JOIN
type RoomConflict = Pick<LobbyRoom, 'id' | 'name' | 'status' | 'currentPlayers' | 'maxPlayers'> & { gameId: string }
type RoomResult =
  | { ok: true; roomDetail: LobbyRoom }
  | { ok: false; code: string; message: string; currentRoom?: RoomConflict }
type RoomSwitch = { room: RoomConflict; event: RoomEntry; payload: object; replace: boolean; onError?: (message: string) => void }

export function useLobbyRoomCommand({
  socket, connected, roomPath, membershipId, timeoutMessage, roomError, language,
}: {
  socket: Socket
  connected: boolean
  roomPath: string
  membershipId?: string
  timeoutMessage: string
  roomError: (code: string, message: string) => string
  language: Language
}) {
  const navigate = useNavigate()
  const { hash, key, state } = useLocation()
  const [busy, setBusy] = useState(false)
  const [roomSwitch, setRoomSwitch] = useState<RoomSwitch | null>(null)
  const pending = useRef(false)
  const mounted = useRef(false)
  const attemptedResume = useRef(false)
  const attemptedInvite = useRef<string | undefined>(undefined)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const send = useCallback(async (event: LobbyCommand, payload: object, {
    replace = false, onError, leaveRoom,
  }: { replace?: boolean; onError?: (message: string) => void; leaveRoom?: RoomConflict } = {}) => {
    if (!socket.connected || pending.current) return
    pending.current = true
    attemptedResume.current = true
    setBusy(true)
    const showError = onError ?? ((message: string) => toast.error(message, { position: 'top-right' }))

    try {
      const request = leaveRoom
        ? { ...payload, leaveRoom: { roomId: leaveRoom.id, gameId: leaveRoom.gameId } }
        : payload
      const result: RoomResult = await socket.timeout(leaveRoom ? 10_000 : 5_000).emitWithAck(event, request)
      if (!mounted.current) return
      if (result.ok) {
        void navigate(`${roomPath}/${result.roomDetail.id}`, { replace, state: { roomDetail: result.roomDetail } })
      } else if (event !== RoomEvents.RESUME && result.code === 'ALREADY_IN_ROOM' && result.currentRoom) {
        setRoomSwitch({ room: result.currentRoom, event, payload, replace, onError })
      } else {
        setRoomSwitch(null)
        showError(result.code === 'INVALID_INVITE' ? translations[language].roomInvite.invalid : roomError(result.code, result.message))
      }
    } catch {
      if (!mounted.current) return
      setRoomSwitch(null)
      showError(timeoutMessage)
      if (socket.connected) socket.emit(LobbyEvents.GET_ROOMS)
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }
  }, [language, navigate, roomError, roomPath, socket, timeoutMessage])

  const roomToResume = typeof state?.roomToResume === 'string' ? state.roomToResume : membershipId

  useEffect(() => {
    if (!connected || busy) return
    const invite = readRoomInvite(hash)
    const roomId = invite?.roomId ?? roomToResume
    if (!roomId) return

    if (invite) {
      if (attemptedInvite.current === key) return
      attemptedInvite.current = key
    } else if (state?.skipAutoResume || attemptedResume.current) {
      return
    }
    const joining = invite && membershipId !== roomId
    void send(joining ? RoomEvents.JOIN : RoomEvents.RESUME, joining ? invite : { roomId }, { replace: true })
  }, [busy, connected, hash, key, membershipId, roomToResume, send, state?.skipAutoResume])

  const alreadyJoiningCurrentRoom = roomSwitch?.event === RoomEvents.JOIN &&
    roomPath === `/${roomSwitch.room.gameId}/game-room` &&
    'roomId' in roomSwitch.payload && roomSwitch.payload.roomId === roomSwitch.room.id
  return {
    busy,
    send,
    roomSwitch,
    cancelSwitch: () => setRoomSwitch(null),
    returnToRoom() {
      if (!roomSwitch || pending.current) return
      const { gameId, id } = roomSwitch.room
      if (roomPath === `/${gameId}/game-room`) {
        void send(RoomEvents.RESUME, { roomId: id }, { replace: roomSwitch.replace })
      } else {
        void navigate(`/${gameId}/lobby`, { replace: roomSwitch.replace, state: { roomToResume: id } })
      }
    },
    confirmSwitch: roomSwitch && !alreadyJoiningCurrentRoom ? () => {
      const { event, payload, replace, onError, room } = roomSwitch
      void send(event, payload, { replace, onError, leaveRoom: room })
    } : undefined,
  }
}
