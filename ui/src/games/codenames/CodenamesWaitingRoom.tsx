import { LogOut, Settings2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CODENAMES_FIRST_TURNS, CODENAMES_PLAYER_COUNTS } from '../../../../shared/codenames-room.mjs'
import { GameRoomHeader } from '../../components/GameRoomHeader'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
import { MemberAvatar } from '../../components/MemberAvatar'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { translations } from '../../i18n/translations'
import { RoomEvents } from '../../realtime/roomEvents'
import { CodenamesResources } from './CodenamesLobby'
import { codenamesLobbyText, codenamesRoomError } from './i18n'
import { CODENAMES_LOBBY_PATH, useCodenamesPlay, type CodenamesRoomDetail } from './playContext'

type RoomResponse = { ok: true; roomDetail: CodenamesRoomDetail } | { ok: false; code: string }

export default function CodenamesWaitingRoom() {
  const { roomId } = useParams()
  const { socket, user, language, connection } = useCodenamesPlay()
  const navigate = useNavigate()
  const messages = translations[language]
  const labels = { ...roomLobbyText[language], ...codenamesLobbyText[language] }
  const [snapshot, setSnapshot] = useState<{ socketId: string; room: CodenamesRoomDetail }>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [activeDialog, setActiveDialog] = useState<'settings' | 'leave'>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const ready = !!room && connection === 'connected' && snapshot?.socketId === socket.id && !syncFailed
  const returnToLobby = () => navigate(CODENAMES_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })

  useEffect(() => {
    if (!roomId) return
    const requestedRoomId = roomId
    let mounted = true
    function receive({ roomDetail }: { roomDetail?: CodenamesRoomDetail }) {
      if (roomDetail?.id === roomId && roomDetail && socket.id) {
        setSnapshot({ room: roomDetail, socketId: socket.id })
      }
    }
    function removed({ roomId: removedId }: { roomId: string }) {
      if (removedId === roomId) void navigate(CODENAMES_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })
    }
    async function resume() {
      const socketId = socket.id
      try {
        const result: RoomResponse = await socket.timeout(5_000).emitWithAck(RoomEvents.RESUME, { roomId })
        if (!mounted || socket.id !== socketId) return
        if (result.ok) {
          receive(result)
          setSyncFailed(false)
        } else {
          removed({ roomId: requestedRoomId })
        }
      } catch {
        if (mounted && socket.connected && socket.id === socketId) setSyncFailed(true)
      }
    }
    function memberLeft(data: { roomId: string; roomDetail?: CodenamesRoomDetail }) {
      if (data.roomDetail) receive(data)
      else removed(data)
    }
    function reconnecting({ userId }: { userId: string }) {
      setSnapshot((current) => current?.room.id === roomId && current ? {
        ...current,
        room: { ...current.room, players: current.room.players.map((player) =>
          player.userId === userId ? { ...player, isConnected: false } : player) },
      } : current)
    }
    socket.on('connect', resume)
    socket.on(RoomEvents.UPDATED, receive)
    socket.on(RoomEvents.LEFT, memberLeft)
    socket.on(RoomEvents.REPLACED, removed)
    socket.on(RoomEvents.KICKED, removed)
    socket.on(RoomEvents.SPECTATING_DISABLED, removed)
    socket.on(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      socket.off('connect', resume)
      socket.off(RoomEvents.UPDATED, receive)
      socket.off(RoomEvents.LEFT, memberLeft)
      socket.off(RoomEvents.REPLACED, removed)
      socket.off(RoomEvents.KICKED, removed)
      socket.off(RoomEvents.SPECTATING_DISABLED, removed)
      socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    }
  }, [navigate, retry, roomId, socket])

  async function submit(event: typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE, settings?: object) {
    if (!ready || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const result: { ok: boolean; code?: string } = await socket.timeout(5_000).emitWithAck(event, { ...settings, roomId })
      if (result.ok || (event === RoomEvents.LEAVE && result.code === 'NOT_IN_ROOM')) {
        setActiveDialog(undefined)
        if (event === RoomEvents.LEAVE) void returnToLobby()
      } else {
        setError(codenamesRoomError(language, result.code ?? 'default'))
      }
    } catch {
      setError(labels.roomRequestTimeout)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function openDialog(dialog: 'settings' | 'leave') {
    setError('')
    setActiveDialog(dialog)
  }

  if (!room) return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <p role="status">{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
      {syncFailed && <button type="button" className="secondary-button mr-2" onClick={() => setRetry(retry + 1)}>{messages.retry}</button>}
      <Link className="game-back-link" state={{ skipAutoResume: true }} to={CODENAMES_LOBBY_PATH}>{labels.backToLobby}</Link>
    </div>
  )

  const firstTurn = room.firstPlayerMode ?? 'randomized'
  const isHost = room.hostUserId === user.id
  const isSpectator = room.spectators.some(({ userId }) => userId === user.id)

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper">
      <GameRoomHeader
        identity={<h1 className="m-0 wrap-anywhere text-center text-lg font-bold">{room.name}</h1>}
        resources={<CodenamesResources />}
        actions={<>
          {isHost && <button type="button" className="secondary-button inline-flex items-center gap-1" disabled={!ready || busy} onClick={() => openDialog('settings')}>
            <Settings2 size={16} aria-hidden="true" />{labels.settings}
          </button>}
          <button type="button" className="secondary-button inline-flex items-center gap-1" disabled={!ready || busy} onClick={() => openDialog('leave')}>
            <LogOut size={16} aria-hidden="true" />{labels.leave}
          </button>
        </>}
        progress={<>
          <span className="font-semibold">{labels.waiting}</span>
          <span className="text-sm text-muted">{labels.firstTurns[firstTurn].label}</span>
        </>}
      />
      <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-6">
        {[
          { title: `${labels.players} (${room.players.length}/${room.maxPlayers})`, members: room.players },
          { title: `${labels.spectators} (${room.spectators.length})`, members: room.spectators },
        ].map(({ title, members }) => (
          <section key={title}>
            <h2 className="m-0 text-base font-bold">{title}</h2>
            <ul className="my-2 grid list-none gap-2 p-0">
              {members.map((member) => (
                <li key={member.userId} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-2">
                  <MemberAvatar avatarId={member.avatarId} size={24} />
                  <span className="wrap-anywhere">{member.displayName}</span>
                  {member.userId === room.hostUserId && <span className="text-xs text-muted">{labels.host}</span>}
                  {'isConnected' in member && !member.isConnected && <span className="text-xs text-muted">{labels.reconnecting}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {syncFailed && <p role="alert" className="m-0 text-danger-red">{labels.roomRequestTimeout} <button type="button" className="secondary-button" onClick={() => setRetry(retry + 1)}>{messages.retry}</button></p>}
        {error && activeDialog !== 'settings' && <p role="alert" className="m-0 text-danger-red">{error}</p>}
      </div>
      {activeDialog === 'settings' && isHost && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? messages.cancel : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers}
        currentSettings={{ name: room.name, maxPlayers: room.maxPlayers, firstPlayerMode: firstTurn, allowSpectators: room.allowSpectators ?? false }}
        firstPlayerOptions={CODENAMES_FIRST_TURNS.map((value) => ({ value, ...labels.firstTurns[value] }))}
        playerCounts={CODENAMES_PLAYER_COUNTS}
        playerCountDropdown
        isPrivate={room.isPrivate}
        minPlayers={room.players.length}
        spectators={room.spectators}
        isSpectator={isSpectator}
        pending={busy}
        disableSubmit={!ready}
        error={error}
        onClose={() => setActiveDialog(undefined)}
        onSave={({ password, ...settings }, confirmRemoveSpectators) => void submit(RoomEvents.UPDATE, {
          ...settings, password, isPrivate: password === undefined ? undefined : !!password.trim(), confirmRemoveSpectators,
        })}
      />}
      {activeDialog === 'leave' && <LeaveRoomDialog
        message={error || labels.leaveQuestion}
        leaveLabel={labels.leaveRoom}
        cancelLabel={messages.cancel}
        disabled={!ready || busy}
        isPending={() => pending.current}
        onClose={() => setActiveDialog(undefined)}
        onConfirm={() => void submit(RoomEvents.LEAVE)}
      />}
    </div>
  )
}
