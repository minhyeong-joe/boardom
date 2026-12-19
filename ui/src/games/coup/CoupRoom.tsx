import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { DEFAULT_ROOM_SEAT_ORDER } from '../../../../shared/room-seats.mjs'
import { COUP_FIRST_PLAYER_MODES, COUP_PACES, COUP_PLAYER_COUNTS } from '../../../../shared/coup-room.mjs'
import { GameRoomDock } from '../../components/GameRoomDock'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
import { MemberAvatar } from '../../components/MemberAvatar'
import { PlayerProfileDialog } from '../../components/PlayerProfileDialog'
import { RoomChat } from '../../components/RoomChat'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { StandardRoomHeader } from '../../components/StandardRoomHeader'
import { useGameRoomDock } from '../../components/useGameRoomDock'
import { roomLobbyText, roomSeatText } from '../../i18n/roomLobbyText'
import { translateRoom } from '../../i18n/roomText'
import { translations } from '../../i18n/translations'
import { RoomEvents } from '../../realtime/roomEvents'
import { roomToast } from '../../realtime/roomToast'
import type { RoomChatActivity } from '../../realtime/useRoomSession'
import { CoupResources } from './CoupLobby'
import { coupFirstPlayerOptions, coupRoomError, coupRoomText } from './i18n'
import { COUP_LOBBY_PATH, COUP_ROOM_PATH } from './paths'
import { useCoupPlay, type CoupRoomDetail } from './playContext'

type RoomCommand = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE | typeof RoomEvents.SET_ROLE | typeof RoomEvents.READY

export default function CoupRoom({ chatActivity, accountPageOpen }: {
  chatActivity: RoomChatActivity
  accountPageOpen: boolean
}) {
  const { roomId } = useParams()
  const { socket, connection, user, language } = useCoupPlay()
  const navigate = useNavigate()
  const labels = roomLobbyText[language]
  const text = coupRoomText[language]
  const messages = translations[language]
  const [snapshot, setSnapshot] = useState<{ socketId: string; room: CoupRoomDetail }>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [dialog, setDialog] = useState<'settings' | 'leave'>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [profileId, setProfileId] = useState<string>()
  const { panel, closePanel, togglePanel, pin } = useGameRoomDock()
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const ready = !!room && connection === 'connected' && snapshot?.socketId === socket.id && !syncFailed

  useEffect(() => {
    if (!roomId) return
    const requestedRoomId = roomId
    let mounted = true

    function receive({ roomDetail }: { roomDetail?: CoupRoomDetail }) {
      if (roomDetail && roomDetail.id === roomId && socket.id) {
        setSnapshot({ room: roomDetail, socketId: socket.id })
        setSyncFailed(false)
      }
    }

    function removed({ roomId: removedId }: { roomId: string }) {
      if (removedId === roomId) void navigate(COUP_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })
    }

    function left(payload: { roomId: string; roomDetail?: CoupRoomDetail }) {
      if (payload.roomDetail) receive(payload)
      else removed(payload)
    }

    async function resume() {
      const socketId = socket.id
      try {
        const result: { ok: true; roomDetail: CoupRoomDetail } | { ok: false } =
          await socket.timeout(5_000).emitWithAck(RoomEvents.RESUME, { roomId })
        if (!mounted || !socket.connected || socket.id !== socketId) return
        if (result.ok) receive(result)
        else removed({ roomId: requestedRoomId })
      } catch {
        if (mounted && socket.connected && socket.id === socketId) setSyncFailed(true)
      }
    }

    const snapshots = [RoomEvents.JOINED, RoomEvents.UPDATED, RoomEvents.PLAYER_RECONNECTING]
    const removals = [RoomEvents.REPLACED, RoomEvents.KICKED, RoomEvents.SPECTATING_DISABLED]
    snapshots.forEach(event => socket.on(event, receive))
    removals.forEach(event => socket.on(event, removed))
    socket.on(RoomEvents.LEFT, left)
    socket.on('connect', resume)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      snapshots.forEach(event => socket.off(event, receive))
      removals.forEach(event => socket.off(event, removed))
      socket.off(RoomEvents.LEFT, left)
      socket.off('connect', resume)
    }
  }, [navigate, retry, roomId, socket])

  async function submit(command: RoomCommand, settings?: object) {
    if (!ready || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')

    function showError(message: string) {
      if (command === RoomEvents.UPDATE || command === RoomEvents.LEAVE) setError(message)
      else roomToast(message, 'error')
    }

    try {
      const result: { ok: boolean; code?: string } = await socket.timeout(5_000).emitWithAck(command, { ...settings, roomId })
      if (command === RoomEvents.LEAVE && (result.ok || result.code === 'NOT_IN_ROOM')) {
        void navigate(COUP_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })
      } else if (!result.ok) {
        showError(coupRoomError(language, result.code ?? 'default'))
      } else if (command === RoomEvents.UPDATE) {
        setDialog(undefined)
      }
    } catch {
      showError(labels.roomRequestTimeout)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function openDialog(next: 'settings' | 'leave') {
    setError('')
    setDialog(next)
  }

  if (!room) return (
    <div className="mx-auto mt-6 grid w-[calc(100%-2rem)] max-w-md gap-3 rounded-xl border border-line bg-paper p-4">
      <p role="status">{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
      {syncFailed && <button type="button" className="secondary-button w-fit" onClick={() => setRetry(value => value + 1)}>{messages.retry}</button>}
      <Link className="game-back-link w-fit" state={{ skipAutoResume: true }} to={COUP_LOBBY_PATH}>{labels.backToLobby}</Link>
    </div>
  )

  const player = room.players.find(member => member.userId === user.id)
  const isSpectator = room.spectators.some(member => member.userId === user.id)
  const isHost = room.hostUserId === user.id
  const firstPlayer = room.firstPlayerMode ?? COUP_FIRST_PLAYER_MODES[0]
  const seatOrder = room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER
  const members = [...room.players, ...room.spectators]
  const profile = members.find(member => member.userId === profileId)

  return (
    <>
      <StandardRoomHeader status={room.status} roomName={room.name} roomHost={room.hostUsername} isPrivate={room.isPrivate}
        invite={{ lobbyPath: COUP_LOBBY_PATH, roomId: room.id, token: room.inviteToken }}
        language={language} currentPlayers={room.currentPlayers} maxPlayers={room.maxPlayers}
        isHost={isHost} isSpectator={isSpectator} spectators={room.spectators} myPlayerId={user.id}
        settings={{ allowSpectators: !!room.allowSpectators, firstPlayerLabel: text.firstPlayer[firstPlayer].label, seatOrder, pace: room.pace }}
        canPlay={room.currentPlayers < room.maxPlayers} amIReady={player?.isReady} disabled={!ready || busy}
        resources={(actions) => <CoupResources roomActions={actions} />} seatShuffle={{ socket, roomId: room.id }} gameProgress={null}
        onOpenProfile={setProfileId} onLeave={() => openDialog('leave')} onSettings={() => openDialog('settings')}
        onSwitchRole={room.allowSpectators ? () => void submit(RoomEvents.SET_ROLE, { role: isSpectator ? 'player' : 'spectator' }) : undefined}
        onReady={player ? () => void submit(RoomEvents.READY, { isReady: !player.isReady }) : undefined}
        t={key => translateRoom(language, key)} />

      <section aria-label={labels.players} className="room-ui mx-auto grid w-full max-w-5xl gap-3 px-3 pt-4 pb-24 sm:px-5">
        <p className="m-0 text-sm text-muted">{text.placeholder}</p>
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {room.players.map(member => (
            <li key={member.userId} className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-paper p-3">
              <MemberAvatar avatarId={member.avatarId} />
              <button type="button" className="min-w-0 cursor-pointer text-left font-semibold wrap-anywhere hover:underline"
                onClick={() => setProfileId(member.userId)}>{member.displayName}</button>
              <span className="ms-auto shrink-0 text-xs text-muted">
                {!member.isConnected ? labels.reconnecting : member.userId === room.hostUserId ? labels.host : member.isReady ? labels.ready : labels.notReady}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {!accountPageOpen && <GameRoomDock open={panel !== null} onClose={closePanel} pinned={pin.pinned}>
        <RoomChat key={room.id} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('chat')}
          profileMemberIds={new Set(members.map(member => member.userId))} onOpenProfile={setProfileId} />
      </GameRoomDock>}
      {!accountPageOpen && profile && <PlayerProfileDialog key={profile.userId} member={profile} language={language}
        roomPath={`${COUP_ROOM_PATH}/${room.id}`} onClose={() => setProfileId(undefined)}
        hostTransfer={isHost ? { socket, roomId: room.id, disabled: !ready || busy } : undefined} />}
      {!accountPageOpen && dialog === 'settings' && isHost && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? messages.cancel : key === 'firstPlayerMode' || key === 'firstPlayerModeHelp' ? text[key] : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers} playerCounts={COUP_PLAYER_COUNTS}
        firstPlayerOptions={coupFirstPlayerOptions(language)} isPrivate={room.isPrivate} minPlayers={room.currentPlayers}
        seatOrderText={roomSeatText[language]} paceSettings={{ language, options: COUP_PACES, help: text.paceHelp }}
        currentSettings={{ name: room.name, maxPlayers: room.maxPlayers, firstPlayerMode: firstPlayer, seatOrder,
          allowSpectators: !!room.allowSpectators, pace: room.pace }}
        spectators={room.spectators} isSpectator={isSpectator} pending={busy} disableSubmit={!ready} error={error}
        onClose={() => setDialog(undefined)}
        onSave={({ password, ...settings }, confirmRemoveSpectators) => void submit(RoomEvents.UPDATE, {
          ...settings, password, isPrivate: password === undefined ? undefined : !!password.trim(), confirmRemoveSpectators,
        })} />}
      {!accountPageOpen && dialog === 'leave' && <LeaveRoomDialog
        message={error || translateRoom(language, 'leaveConfirm')} leaveLabel={labels.leaveRoom} cancelLabel={messages.cancel}
        disabled={!ready || busy} isPending={() => pending.current}
        onClose={() => setDialog(undefined)} onConfirm={() => void submit(RoomEvents.LEAVE)} />}
    </>
  )
}
