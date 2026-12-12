import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { SECRET_HITLER_DEFAULT_FIRST_PRESIDENT, SECRET_HITLER_PLAYER_COUNTS } from '../../../../shared/secret-hitler-room.mjs'
import { GameRoomDock } from '../../components/GameRoomDock'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
import { MemberAvatar } from '../../components/MemberAvatar'
import { PlayerProfileDialog } from '../../components/PlayerProfileDialog'
import { RoomChat } from '../../components/RoomChat'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { StandardRoomHeader } from '../../components/StandardRoomHeader'
import { useGameRoomDock } from '../../components/useGameRoomDock'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { translateRoom } from '../../i18n/roomText'
import { translations } from '../../i18n/translations'
import { RoomEvents } from '../../realtime/roomEvents'
import type { RoomChatActivity } from '../../realtime/useRoomSession'
import { secretHitlerFirstPresidentOptions, secretHitlerRoomError, secretHitlerRoomText } from './i18n'
import { SECRET_HITLER_LOBBY_PATH, SECRET_HITLER_ROOM_PATH } from './paths'
import { useSecretHitlerPlay, type SecretHitlerRoomDetail } from './playContext'
import { SecretHitlerResources } from './SecretHitlerLobby'

type RoomSnapshot = { roomDetail: SecretHitlerRoomDetail }
type RoomCommand = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE | typeof RoomEvents.SET_ROLE
type RoomDialog = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE
const exitOptions = { replace: true, state: { skipAutoResume: true } }

export default function SecretHitlerRoom({ accountPageOpen, chatActivity }: {
  accountPageOpen: boolean
  chatActivity: RoomChatActivity
}) {
  const { roomId } = useParams()
  const navigate = useNavigate()
  const { socket, user, language, connection } = useSecretHitlerPlay()
  const labels = roomLobbyText[language]
  const messages = translations[language]
  const text = secretHitlerRoomText[language]
  const { panel, pin, closePanel, togglePanel } = useGameRoomDock()
  const [snapshot, setSnapshot] = useState<{ room: SecretHitlerRoomDetail; socketId: string }>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [dialog, setDialog] = useState<RoomDialog>()
  const [profileId, setProfileId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const ready = !!room && snapshot?.socketId === socket.id && connection === 'connected' && !syncFailed

  useEffect(() => {
    let mounted = true
    function receive({ roomDetail }: RoomSnapshot) {
      if (roomDetail.id === roomId && socket.id) {
        setSnapshot({ room: roomDetail, socketId: socket.id })
        setSyncFailed(false)
      }
    }
    function removed(event: { roomId: string }) {
      if (event.roomId === roomId) void navigate(SECRET_HITLER_LOBBY_PATH, exitOptions)
    }
    function left(event: { roomId: string; roomDetail?: SecretHitlerRoomDetail }) {
      if (event.roomDetail) receive({ roomDetail: event.roomDetail })
      else removed(event)
    }
    function reconnecting({ userId }: { userId: string }) {
      setSnapshot((current) => current?.room.id === roomId && current ? {
        ...current,
        room: { ...current.room, players: current.room.players.map((player) =>
          player.userId === userId ? { ...player, isConnected: false } : player) },
      } : current)
    }
    async function resume() {
      if (!roomId) return
      const socketId = socket.id
      try {
        const result: ({ ok: true } & RoomSnapshot) | { ok: false } =
          await socket.timeout(5_000).emitWithAck(RoomEvents.RESUME, { roomId })
        if (!mounted || socket.id !== socketId) return
        if (result.ok) receive(result)
        else removed({ roomId })
      } catch {
        if (mounted && socket.connected && socket.id === socketId) setSyncFailed(true)
      }
    }
    socket.on('connect', resume)
    socket.on(RoomEvents.JOINED, receive)
    socket.on(RoomEvents.UPDATED, receive)
    socket.on(RoomEvents.LEFT, left)
    socket.on(RoomEvents.REPLACED, removed)
    socket.on(RoomEvents.KICKED, removed)
    socket.on(RoomEvents.SPECTATING_DISABLED, removed)
    socket.on(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      socket.off('connect', resume)
      socket.off(RoomEvents.JOINED, receive)
      socket.off(RoomEvents.UPDATED, receive)
      socket.off(RoomEvents.LEFT, left)
      socket.off(RoomEvents.REPLACED, removed)
      socket.off(RoomEvents.KICKED, removed)
      socket.off(RoomEvents.SPECTATING_DISABLED, removed)
      socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    }
  }, [navigate, retry, roomId, socket])

  async function submit(event: RoomCommand, payload?: object) {
    if (!ready || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    const report = (message: string) => {
      if (event === RoomEvents.SET_ROLE) toast.error(message, { position: 'top-right' })
      else setError(message)
    }
    try {
      const result: { ok: boolean; code?: string } = await socket.timeout(5_000).emitWithAck(event, { ...payload, roomId })
      if (event === RoomEvents.LEAVE && (result.ok || result.code === 'NOT_IN_ROOM')) {
        void navigate(SECRET_HITLER_LOBBY_PATH, exitOptions)
      } else if (result.ok) {
        if (event === RoomEvents.UPDATE) setDialog(undefined)
      } else {
        report(secretHitlerRoomError(language, result.code ?? 'default'))
      }
    } catch {
      report(labels.roomRequestTimeout)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  if (!room || syncFailed) return (
    <div className="mx-auto mt-6 w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-paper p-4">
      <p role="status">{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
      {syncFailed && <button type="button" className="secondary-button mr-2" onClick={() => setRetry(retry + 1)}>{messages.retry}</button>}
      <Link className="game-back-link" state={exitOptions.state} to={SECRET_HITLER_LOBBY_PATH}>{labels.backToLobby}</Link>
    </div>
  )

  const isHost = room.hostUserId === user.id
  const firstPresident = room.firstPlayerMode ?? SECRET_HITLER_DEFAULT_FIRST_PRESIDENT
  const player = room.players.find(({ userId }) => userId === user.id)
  const isSpectator = room.spectators.some(({ userId }) => userId === user.id)
  const peers = [...room.players, ...room.spectators].filter(({ userId }) => userId !== user.id)
  const profileMember = peers.find(({ userId }) => userId === profileId)
  const openDialog = (next: RoomDialog) => { setError(''); setDialog(next) }

  return (
    <>
      <StandardRoomHeader status={room.status} roomName={room.name} roomHost={room.hostUsername}
        currentPlayers={room.currentPlayers} maxPlayers={room.maxPlayers} language={language}
        invite={{ lobbyPath: SECRET_HITLER_LOBBY_PATH, roomId: room.id, token: room.inviteToken }}
        isPrivate={room.isPrivate} isHost={isHost} isSpectator={isSpectator} myPlayerId={user.id}
        spectators={room.allowSpectators ? room.spectators : undefined}
        settings={{ allowSpectators: !!room.allowSpectators, firstPlayerLabel: text.firstPresident[firstPresident].label }}
        canPlay={room.currentPlayers < room.maxPlayers} amIReady={player?.isReady} disabled={!ready || busy}
        resources={(actions) => <SecretHitlerResources roomActions={actions} />} gameProgress={null}
        onOpenProfile={setProfileId} onLeave={() => openDialog(RoomEvents.LEAVE)} onSettings={() => openDialog(RoomEvents.UPDATE)}
        onSwitchRole={room.allowSpectators ? () => void submit(RoomEvents.SET_ROLE, { role: isSpectator ? 'player' : 'spectator' }) : undefined}
        onReady={player ? () => socket.emit(RoomEvents.READY) : undefined}
        t={(key) => key === 'firstPlayerMode' ? text.firstPlayerMode : translateRoom(language, key)}
      />
      <section className="room-ui mx-auto grid w-full max-w-5xl gap-3 px-4 pt-6 pb-20 sm:px-6">
        <h2 className="m-0 text-lg font-semibold">{text.waitingRoom}</h2>
        <p className="m-0 text-sm text-muted">{text.gameplayPending}</p>
        <ul aria-label={labels.players} className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {room.players.map((member) => (
            <li key={member.userId} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-paper p-2 text-sm">
              <button type="button" disabled={member.userId === user.id} onClick={() => setProfileId(member.userId)}
                className="inline-flex min-w-0 items-center gap-2 rounded-lg border-0 bg-transparent p-1 text-left font-semibold text-ink enabled:hover:bg-raised disabled:opacity-100">
                <MemberAvatar avatarId={member.avatarId} />
                <span className="min-w-0 wrap-anywhere">{member.displayName}</span>
              </button>
              <span className="shrink-0 pe-1 text-xs text-muted">
                {!member.isConnected ? labels.reconnecting : member.userId === room.hostUserId ? labels.host : member.isReady ? labels.ready : labels.notReady}
              </span>
            </li>
          ))}
        </ul>
      </section>
      {!accountPageOpen && <GameRoomDock open={panel === 'chat'} onClose={closePanel} pinned={pin.pinned}>
        <RoomChat key={room.id} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('chat')}
          profileMemberIds={new Set(peers.map(({ userId }) => userId))} onOpenProfile={setProfileId} />
      </GameRoomDock>}
      {!accountPageOpen && profileMember && <PlayerProfileDialog key={profileMember.userId} member={profileMember} language={language}
        roomPath={`${SECRET_HITLER_ROOM_PATH}/${room.id}`} onClose={() => setProfileId(undefined)}
        hostTransfer={isHost ? { socket, roomId: room.id, disabled: !ready || busy } : undefined} />}
      {!accountPageOpen && dialog === RoomEvents.UPDATE && isHost && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? messages.cancel : key === 'firstPlayerMode' || key === 'firstPlayerModeHelp' ? text[key] : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers} playerCounts={SECRET_HITLER_PLAYER_COUNTS} playerCountDropdown
        firstPlayerOptions={secretHitlerFirstPresidentOptions(language)} isPrivate={room.isPrivate} minPlayers={room.currentPlayers}
        currentSettings={{ name: room.name, maxPlayers: room.maxPlayers, firstPlayerMode: firstPresident, allowSpectators: !!room.allowSpectators }}
        spectators={room.spectators} isSpectator={isSpectator} pending={busy} disableSubmit={!ready} error={error}
        onClose={() => setDialog(undefined)} onSave={({ password, ...settings }, confirmRemoveSpectators) => void submit(RoomEvents.UPDATE, {
          ...settings, password, isPrivate: password === undefined ? undefined : !!password.trim(), confirmRemoveSpectators,
        })} />}
      {!accountPageOpen && dialog === RoomEvents.LEAVE && <LeaveRoomDialog message={error || translateRoom(language, 'leaveConfirm')}
        leaveLabel={labels.leaveRoom} cancelLabel={messages.cancel} disabled={!ready || busy} isPending={() => pending.current}
        onClose={() => setDialog(undefined)} onConfirm={() => void submit(RoomEvents.LEAVE)} />}
    </>
  )
}
