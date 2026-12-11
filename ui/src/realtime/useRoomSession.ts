import { useCallback, useEffect, useState } from 'react'
import { matchPath } from 'react-router'
import { ChatEvents, LobbyEvents, RoomEvents, type ChatEntryPayload } from './roomEvents'
import { useGameConnection } from './useGameConnection'
import type { useRoomChatSound } from './useRoomChatSound'
import type { LobbyRoom } from './useRoomLobby'

type RoomSummary = Pick<LobbyRoom, 'id' | 'name' | 'status' | 'currentPlayers' | 'maxPlayers'>
type GameConnection = ReturnType<typeof useGameConnection>
type RoomChatSound = ReturnType<typeof useRoomChatSound>

type RoomMembership = {
  storageKey: string
  room: RoomSummary
  latestMessageId: number
  readThroughId: number
}

export type RoomChatActivity = {
  unreadRoomId: string | undefined
  markRead: (roomId: string, throughId: number) => void
  sound: RoomChatSound
}

export type CurrentRoom = RoomSummary & {
  gameId: string
  path: string
  connection: GameConnection['connection']
  unreadMessageId: number | undefined
}

export function useRoomSession(
  gameId: string,
  roomBasePath: string,
  accountId: string | undefined,
  pathname: string,
  sound: RoomChatSound,
  trackActiveUsers: boolean,
) {
  const storageKey = accountId ? `boardom:room:${accountId}:${gameId}` : undefined
  const [membership, setMembership] = useState<RoomMembership | null>(null)
  const [activeUserCount, setActiveUserCount] = useState<number>()
  const currentMembership = membership?.storageKey === storageKey ? membership : null
  const room = currentMembership?.room
  const enabled = !!storageKey &&
    (trackActiveUsers || !!room || !!sessionStorage.getItem(storageKey) || !!matchPath(`/${gameId}/*`, pathname))
  const game = useGameConnection(gameId, enabled ? accountId : undefined)
  const { socket, connection } = game
  const { play } = sound

  useEffect(() => {
    if (!accountId || !trackActiveUsers) return

    const subscribe = () => socket.emit(LobbyEvents.ACTIVE_USERS, true)
    const clearCount = () => setActiveUserCount(undefined)
    socket.on('connect', subscribe)
    socket.on('disconnect', clearCount)
    socket.on(LobbyEvents.ACTIVE_USERS, setActiveUserCount)
    if (socket.connected) subscribe()

    return () => {
      socket.off('connect', subscribe)
      socket.off('disconnect', clearCount)
      socket.off(LobbyEvents.ACTIVE_USERS, setActiveUserCount)
      if (socket.connected) socket.emit(LobbyEvents.ACTIVE_USERS, false)
      clearCount()
    }
  }, [accountId, socket, trackActiveUsers])

  useEffect(() => {
    if (!enabled || !storageKey || !accountId) return

    const refreshSession = () => {
      const roomId = sessionStorage.getItem(storageKey)
      socket.emit(RoomEvents.SESSION, { roomId })
    }

    const onSession = (nextRoom: RoomSummary | null) => {
      if (nextRoom) sessionStorage.setItem(storageKey, nextRoom.id)
      else sessionStorage.removeItem(storageKey)
      setMembership((current) => {
        if (!nextRoom) return null
        if (current?.storageKey === storageKey && current.room.id === nextRoom.id) {
          return { ...current, room: nextRoom }
        }
        return { storageKey, room: nextRoom, latestMessageId: 0, readThroughId: 0 }
      })
    }

    const onRoomChanged = ({ roomDetail }: { roomDetail?: RoomSummary }) => {
      if (!roomDetail) return
      setMembership((current) => current?.storageKey === storageKey && current.room.id === roomDetail.id
        ? { ...current, room: roomDetail }
        : current)
    }

    const onRemoved = ({ roomId }: { roomId: string }) => {
      if (roomId === sessionStorage.getItem(storageKey)) onSession(null)
    }

    let lastMessage: { roomId: string; id: number } | undefined
    const onChatEntry = ({ roomId, entry }: ChatEntryPayload) => {
      if (entry.kind !== 'message' || entry.userId === accountId || roomId !== sessionStorage.getItem(storageKey)) return
      if (lastMessage?.roomId === roomId && entry.id <= lastMessage.id) return
      lastMessage = { roomId, id: entry.id }
      play('message')
      setMembership((current) => current?.storageKey === storageKey && current.room.id === roomId &&
        entry.id > current.latestMessageId
        ? { ...current, latestMessageId: entry.id }
        : current)
    }

    socket.on('connect', refreshSession)
    socket.on(RoomEvents.SESSION, onSession)
    socket.on(RoomEvents.JOINED, onRoomChanged)
    socket.on(RoomEvents.UPDATED, onRoomChanged)
    socket.on(RoomEvents.LEFT, onRoomChanged)
    socket.on(RoomEvents.REPLACED, onRemoved)
    socket.on(RoomEvents.KICKED, onRemoved)
    socket.on(RoomEvents.SPECTATING_DISABLED, onRemoved)
    socket.on(ChatEvents.ENTRY, onChatEntry)
    if (socket.connected) refreshSession()

    return () => {
      socket.off('connect', refreshSession)
      socket.off(RoomEvents.SESSION, onSession)
      socket.off(RoomEvents.JOINED, onRoomChanged)
      socket.off(RoomEvents.UPDATED, onRoomChanged)
      socket.off(RoomEvents.LEFT, onRoomChanged)
      socket.off(RoomEvents.REPLACED, onRemoved)
      socket.off(RoomEvents.KICKED, onRemoved)
      socket.off(RoomEvents.SPECTATING_DISABLED, onRemoved)
      socket.off(ChatEvents.ENTRY, onChatEntry)
    }
  }, [accountId, enabled, play, socket, storageKey])

  const markRead = useCallback((roomId: string, throughId: number) => {
    setMembership((current) => current && current.storageKey === storageKey && current.room.id === roomId &&
      throughId > current.readThroughId
      ? { ...current, readThroughId: throughId }
      : current)
  }, [storageKey])

  const roomId = room?.id
  const path = roomId ? `${roomBasePath}/${roomId}` : undefined
  const isIdle = pathname !== path

  useEffect(() => {
    if (roomId && connection === 'connected') socket.emit(RoomEvents.SET_IDLE, { roomId, isIdle })
  }, [connection, isIdle, roomId, socket])

  const unreadMessageId = currentMembership && currentMembership.latestMessageId > currentMembership.readThroughId
    ? currentMembership.latestMessageId
    : undefined
  const currentRoom: CurrentRoom | null = room && path && connection !== 'sessionUnavailable'
    ? { ...room, gameId, path, connection, unreadMessageId }
    : null
  const chatActivity: RoomChatActivity = { unreadRoomId: unreadMessageId !== undefined ? roomId : undefined, markRead, sound }

  const activeUsers = trackActiveUsers && connection === 'connected' ? activeUserCount : undefined
  return { game, currentRoom, chatActivity, activeUsers }
}
