import { useCallback, useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { toast } from 'sonner'
import {
  ExplodingKittensGameEvents as Events, type ExplodingKittensAck as Ack, type ExplodingKittensAction as Action,
  type ExplodingKittensCommand, type ExplodingKittensStatePacket as Packet, type ExplodingKittensWatchRequest,
} from '../../../../shared/exploding-kittens-game.mjs'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import type { Language } from '../../i18n/translations'
import { roomToast } from '../../realtime/roomToast'
import type { GameConnection } from '../../realtime/useGameConnection'
import { kittensRoomError, matchText } from './i18n'

type Snapshot = Packet & { socketId: string }

export function useMatchSocket(socket: Socket, roomId: string | undefined, connection: GameConnection, language: Language) {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const pending = useRef(false)
  const pushed = useRef(0)
  const current = snapshot?.roomId === roomId ? snapshot : undefined
  const ready = connection === 'connected' && !!current?.socketId && current.socketId === socket.id
  const game = ready ? current?.state : undefined

  const receive = useCallback((packet: Packet, socketId: string) => {
    if (packet.roomId !== roomId) return
    const { state } = packet
    const timer = state?.timer
    const localTimer = timer && typeof timer.remainingMs === 'number'
      ? { ...timer, endsAt: Date.now() + timer.remainingMs }
      : timer
    setSnapshot(previous => {
      if (previous?.socketId === socketId && previous.state && state &&
          previous.state.matchId === state.matchId && previous.state.revision > state.revision) return previous
      return { ...packet, state: state && { ...state, timer: localTimer ?? null }, socketId }
    })
    setFailed(false)
  }, [roomId])

  const refresh = useCallback(async () => {
    const socketId = socket.id
    if (!roomId || !socket.connected || !socketId) return
    const generation = pushed.current
    try {
      const reply: (Packet & { ok: true }) | { ok: false; code: string } = await socket.timeout(5000).emitWithAck(Events.REQUEST_STATE, { roomId })
      if (socket.id !== socketId || pushed.current !== generation) return
      if (reply.ok) receive(reply, socketId)
      else if (reply.code !== 'NOT_IN_ROOM') setFailed(true)
    } catch {
      if (socket.id === socketId && pushed.current === generation) setFailed(true)
    }
  }, [receive, roomId, socket])

  useEffect(() => {
    let subscribed = true
    function incoming(packet: Packet) {
      if (!socket.id || packet.roomId !== roomId) return
      pushed.current++
      receive(packet, socket.id)
    }
    socket.on(Events.STATE, incoming)
    socket.on('connect', refresh)
    if (socket.connected) queueMicrotask(() => { if (subscribed) void refresh() })
    return () => {
      subscribed = false
      socket.off(Events.STATE, incoming)
      socket.off('connect', refresh)
    }
  }, [receive, refresh, roomId, socket])

  async function send(event: string, payload: object) {
    const socketId = socket.id
    if (!socketId || !socket.connected || pending.current) return
    pending.current = true
    setBusy(true)
    const text = matchText[language]
    try {
      const reply: Ack = await socket.timeout(5000).emitWithAck(event, payload)
      if (socket.id !== socketId || reply.ok) return
      if (event === Events.START) {
        const issues: Record<string, string> = text.startIssues
        roomToast(issues[reply.code] ?? kittensRoomError(language, reply.code), 'error')
      } else toast.error(text.rejected, { position: 'bottom-right' })
      await refresh()
    } catch {
      if (socket.id === socketId) {
        roomToast(roomLobbyText[language].roomRequestTimeout, 'error')
        await refresh()
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function start(fillBots: boolean) {
    if (roomId) void send(Events.START, { roomId, fillBots })
  }

  function act(action: Action) {
    if (!roomId || !game) return
    const payload: ExplodingKittensCommand = {
      roomId, matchId: game.matchId, decisionId: game.decisionId, commandId: crypto.randomUUID(), action,
    }
    void send(Events.ACTION, payload)
  }

  function watch(userId: string | null) {
    if (!roomId || !game) return
    const payload: ExplodingKittensWatchRequest = { roomId, matchId: game.matchId, userId }
    void send(Events.WATCH_PLAYER, payload)
  }

  return { game, ready, failed, busy, refresh, start, act, watch }
}
