import { Bot, Clock3, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { roomToast } from '../../realtime/roomToast'
import { SECRET_HITLER_STARTING_POLICIES, SecretHitlerGameEvents, secretHitlerBoardForPlayerCount,
  type SecretHitlerAction, type SecretHitlerActionRequest, type SecretHitlerActionResult,
  type SecretHitlerStartResult, type SecretHitlerStatePayload, type SecretHitlerStateResult } from '../../../../shared/secret-hitler-game.mjs'
import { SECRET_HITLER_DEFAULT_FIRST_PRESIDENT, SECRET_HITLER_PACES, SECRET_HITLER_PLAYER_COUNTS, type SecretHitlerStartIssue } from '../../../../shared/secret-hitler-room.mjs'
import { DEFAULT_ROOM_SEAT_ORDER } from '../../../../shared/room-seats.mjs'
import { GameRoomDock, GameRoomDockButton, GameRoomDockCloseButton, GameRoomDockPinButton } from '../../components/GameRoomDock'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
import { MemberAvatar } from '../../components/MemberAvatar'
import { PlayerProfileDialog } from '../../components/PlayerProfileDialog'
import { RoomChat } from '../../components/RoomChat'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { StandardRoomHeader } from '../../components/StandardRoomHeader'
import { useGameRoomDock } from '../../components/useGameRoomDock'
import { useRoomEndEarly } from '../../components/useRoomEndEarly'
import { roomLobbyText, roomSeatText } from '../../i18n/roomLobbyText'
import { translateRoom } from '../../i18n/roomText'
import { translations } from '../../i18n/translations'
import { RoomEvents } from '../../realtime/roomEvents'
import type { RoomChatActivity } from '../../realtime/useRoomSession'
import { secretHitlerFirstPresidentOptions, secretHitlerPaceHelp, secretHitlerPlayText, secretHitlerRoomError, secretHitlerRoomText } from './i18n'
import { GameTable, PolicyTable, RoleSetupSummary } from './GameTable'
import { MatchHistory } from './MatchHistory'
import { SECRET_HITLER_LOBBY_PATH, SECRET_HITLER_ROOM_PATH } from './paths'
import { useSecretHitlerPlay, type SecretHitlerRoomDetail } from './playContext'
import { SecretHitlerResources } from './SecretHitlerLobby'
import { SecretHitlerMatch } from './SecretHitlerMatch'
import { useTablePresentation } from './useTablePresentation'

type RoomSnapshot = { roomDetail: SecretHitlerRoomDetail }
type RoomCommand = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE | typeof RoomEvents.SET_ROLE | typeof RoomEvents.READY
type RoomDialog = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE
type MatchSnapshot = SecretHitlerStatePayload & { socketId: string; fresh: boolean }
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
  const playText = secretHitlerPlayText[language]
  const { panel, pin, closePanel, togglePanel } = useGameRoomDock()
  const historyId = useId()
  const [snapshot, setSnapshot] = useState<{ room: SecretHitlerRoomDetail; socketId: string }>()
  const [matchSnapshot, setMatchSnapshot] = useState<MatchSnapshot>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [dialog, setDialog] = useState<RoomDialog>()
  const [profileId, setProfileId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const match = matchSnapshot?.roomId === roomId ? matchSnapshot : undefined
  const game = match?.state
  const ready = !!room && snapshot?.socketId === socket.id && connection === 'connected' && !syncFailed
  const matchReady = ready && !!match && match.socketId === socket.id
  const feedback = useTablePresentation(game, match?.socketId, matchReady && !accountPageOpen)
  const botMatch = game?.seats.some(({ isBot }) => isBot)
  const endEarly = useRoomEndEarly({ socket, language, roomId, eligible: !!game?.canRequestEndEarly && room?.status === 'in-progress',
    ready: matchReady, blocked: !!dialog || !!profileId || accountPageOpen,
    question: botMatch ? playText.botEndEarlyQuestion : playText.endEarlyQuestion, passedMessage: playText.aborted })

  useEffect(() => {
    let mounted = true
    function receive({ roomDetail }: RoomSnapshot) {
      if (roomDetail && roomDetail.id === roomId && socket.id) {
        setSnapshot({ room: roomDetail, socketId: socket.id })
        setSyncFailed(false)
      }
    }
    function removed(event: { roomId: string }) {
      if (event.roomId === roomId) void navigate(SECRET_HITLER_LOBBY_PATH, exitOptions)
    }
    function receiveMatch(payload: SecretHitlerStatePayload) {
      const socketId = socket.id
      if (payload.roomId !== roomId || !socketId) return
      setMatchSnapshot((previous) => mergeMatchSnapshot(previous, payload, socketId))
    }
    function left(event: { roomId: string; roomDetail?: SecretHitlerRoomDetail }) {
      if (event.roomDetail) receive({ roomDetail: event.roomDetail })
      else removed(event)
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
    socket.on(SecretHitlerGameEvents.STATE, receiveMatch)
    socket.on(RoomEvents.JOINED, receive)
    socket.on(RoomEvents.UPDATED, receive)
    socket.on(RoomEvents.LEFT, left)
    socket.on(RoomEvents.REPLACED, removed)
    socket.on(RoomEvents.KICKED, removed)
    socket.on(RoomEvents.SPECTATING_DISABLED, removed)
    socket.on(RoomEvents.PLAYER_RECONNECTING, receive)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      socket.off('connect', resume)
      socket.off(SecretHitlerGameEvents.STATE, receiveMatch)
      socket.off(RoomEvents.JOINED, receive)
      socket.off(RoomEvents.UPDATED, receive)
      socket.off(RoomEvents.LEFT, left)
      socket.off(RoomEvents.REPLACED, removed)
      socket.off(RoomEvents.KICKED, removed)
      socket.off(RoomEvents.SPECTATING_DISABLED, removed)
      socket.off(RoomEvents.PLAYER_RECONNECTING, receive)
    }
  }, [navigate, retry, roomId, socket])

  async function refreshMatch(socketId: string) {
    if (!roomId || socket.id !== socketId) return
    try {
      const result: SecretHitlerStateResult = await socket.timeout(5_000).emitWithAck(SecretHitlerGameEvents.REQUEST_STATE, { roomId })
      if (result.ok && socket.id === socketId) setMatchSnapshot((previous) => mergeMatchSnapshot(previous, result, socketId))
    } catch {
      if (socket.id === socketId) setSyncFailed(true)
    }
  }

  async function submitGame(command: SecretHitlerAction | { type: 'return-to-waiting' } | 'start' | 'start-with-bots') {
    const socketId = socket.id
    const starting = typeof command === 'string'
    if (!roomId || !socketId || !socket.connected || !matchReady || pending.current) return
    if (!starting && !game) return
    pending.current = true
    setBusy(true)
    try {
      let result: SecretHitlerStartResult | SecretHitlerActionResult
      if (starting) {
        result = await socket.timeout(5_000).emitWithAck(SecretHitlerGameEvents.START, { roomId, fillBots: command === 'start-with-bots' })
      } else if (game) {
        const payload: SecretHitlerActionRequest = command.type === 'return-to-waiting'
          ? { roomId, matchId: game.matchId, action: command }
          : { roomId, matchId: game.matchId, decisionId: game.decisionId, action: command }
        result = await socket.timeout(5_000).emitWithAck(SecretHitlerGameEvents.ACTION, payload)
      } else return
      if (socket.id !== socketId || result.ok) return
      const startIssue = command === 'start-with-bots' && result.code === 'INVALID_PLAYER_COUNT' ? text.botNeedsEmptySeat
        : text.startIssues[result.code as SecretHitlerStartIssue]
      const message = starting ? startIssue ?? secretHitlerRoomError(language, result.code)
        : result.code === 'TIME_EXPIRED' ? playText.timeExpired
          : result.code === 'INVALID_TARGET' || result.code === 'INVALID_POLICY' ? playText.invalidChoice : playText.rejectedAction
      if (starting || command.type === 'return-to-waiting') roomToast(message, 'error')
      else toast.error(message, { position: 'bottom-right' })
      if (!starting) await refreshMatch(socketId)
    } catch {
      if (socket.id !== socketId) return
      if (starting || command.type === 'return-to-waiting') roomToast(labels.roomRequestTimeout, 'error')
      else toast.error(labels.roomRequestTimeout, { position: 'bottom-right' })
      await refreshMatch(socketId)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  async function submit(event: RoomCommand, payload?: object) {
    if (!ready || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    const report = (message: string) => {
      if (event === RoomEvents.SET_ROLE || event === RoomEvents.READY) roomToast(message, 'error')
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
  const pace = room.pace ?? SECRET_HITLER_PACES[0]
  const player = room.players.find(({ userId }) => userId === user.id)
  const isSpectator = room.spectators.some(({ userId }) => userId === user.id)
  const chatReadOnly = room.status === 'in-progress' &&
    (isSpectator || game?.seats.some(({ userId, alive }) => userId === user.id && !alive))
  const peers = [...room.players, ...room.spectators].filter(({ userId }) => userId !== user.id)
  const profileMember = peers.find(({ userId }) => userId === profileId)
  const openDialog = (next: RoomDialog) => { setError(''); setDialog(next) }
  const seatName = (id: string) => game?.seats.find(({ userId }) => userId === id)?.displayName ?? ''
  const emptySeats = room.maxPlayers - room.currentPlayers
  const canShowBotStart = room.testBotsEnabled && isHost && room.status === 'waiting' && emptySeats > 0
  const botStartHint = room.botStartIssue === 'INVALID_PLAYER_COUNT' ? text.botNeedsEmptySeat
    : room.botStartIssue ? text.startIssues[room.botStartIssue] : text.botSeats(emptySeats)
  const lastGovernment = game?.phase === 'nomination' && game.lastGovernment
  const progressDetail = endEarly.waiting ? playText.endEarlyWaiting
    : lastGovernment ? playText.lastGovernment(seatName(lastGovernment.presidentId), seatName(lastGovernment.chancellorId))
      : game?.phase === 'election' ? playText.ballots(game.votedUserIds.length, game.seats.filter(({ alive }) => alive).length) : null
  const matchProgress = game && <div className="sh-match-progress" aria-live="polite">
    <h1>{playText.round(game.round)} · {playText.phase[game.phase]}{game.specialElectionCallerId && ` · ${playText.specialRound}`}</h1>
    {progressDetail && <span>{progressDetail}</span>}
  </div>
  const matchControls = game && <>
    {matchProgress}
    <button type="button" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
      title={playText.sound} aria-label={playText.sound}
      aria-pressed={feedback.soundEnabled} onClick={feedback.toggleSound}>
      {feedback.soundEnabled ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
    </button>
  </>
  const seatingProgress = room.status === 'finished' ? <span role="status" className="text-sm text-muted">{playText.waitingReturns}</span>
    : canShowBotStart ? <button type="button" className="secondary-button inline-flex items-center gap-2"
      disabled={!matchReady || busy || room.botStartIssue !== null} title={botStartHint} onClick={() => void submitGame('start-with-bots')}>
      <Bot size={16} aria-hidden="true" />{text.startWithBots}
    </button> : null

  return (
    <>
      <StandardRoomHeader status={room.status} roomName={room.name} roomHost={room.hostUsername}
        currentPlayers={game?.seats.length ?? room.currentPlayers} maxPlayers={room.maxPlayers} language={language}
        invite={{ lobbyPath: SECRET_HITLER_LOBBY_PATH, roomId: room.id, token: room.inviteToken }}
        isPrivate={room.isPrivate} isHost={isHost} isSpectator={isSpectator} myPlayerId={user.id}
        spectators={room.allowSpectators ? room.spectators : undefined}
        settings={{
          pace,
          allowSpectators: !!room.allowSpectators,
          firstPlayerLabel: text.firstPresident[firstPresident].label,
          seatOrder: room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER,
        }}
        canPlay={room.currentPlayers < room.maxPlayers} amIReady={player?.isReady} disabled={!ready || busy}
        canStartGame={matchReady && room.startIssue === null && !game}
        startDisabledHint={room.startIssue && room.status === 'waiting' ? text.startIssues[room.startIssue] : undefined}
        resources={(actions) => <SecretHitlerResources roomActions={actions} />}
        seatShuffle={{ socket, roomId: room.id }}
        gameProgress={matchControls}
        timer={matchReady && !accountPageOpen && game?.timer ? {
          ...game.timer,
          sound: feedback.soundEnabled && game.private?.decision ? { socket, roomId: room.id } : undefined,
        } : undefined}
        additionalProgress={room.status !== 'in-progress' ? matchControls ?? seatingProgress : undefined}
        onOpenProfile={setProfileId} onLeave={() => openDialog(RoomEvents.LEAVE)} onSettings={() => openDialog(RoomEvents.UPDATE)}
        onSwitchRole={room.allowSpectators ? () => void submit(RoomEvents.SET_ROLE, { role: isSpectator ? 'player' : 'spectator' }) : undefined}
        onReady={room.status === 'waiting' && player ? () => void submit(RoomEvents.READY, { isReady: !player.isReady }) : undefined}
        onStartGame={room.status === 'waiting' && !game ? () => void submitGame('start') : undefined}
        onEndEarly={endEarly.onEndEarly}
        t={(key) => key === 'firstPlayerMode' ? text.firstPlayerMode : translateRoom(language, key)}
      />
      {game ? <SecretHitlerMatch key={game.matchId} game={game} userId={user.id} language={language} members={room.players}
        isSpectator={isSpectator}
        disabled={!matchReady || busy || accountPageOpen} connected={matchReady} feedback={feedback}
        fresh={!!match?.fresh} onProfile={setProfileId}
        onAction={(action) => void submitGame(action)} onReturn={() => void submitGame({ type: 'return-to-waiting' })} /> : room.status === 'in-progress' ? (
        <p role="status" className="mx-auto max-w-5xl px-4 py-8 text-sm text-muted">{messages.loading}</p>
      ) : <section aria-label={labels.players} className="sh-live-table room-ui mx-auto w-full max-w-[92rem] px-3 pb-24 pt-4 sm:px-5">
        <GameTable seats={room.players.map((member) => {
          const viewingResults = room.reviewingUserIds?.includes(member.userId)
          return {
            id: member.userId, name: member.displayName,
            avatar: <MemberAvatar avatarId={member.avatarId} size={32} />,
            ready: !viewingResults && member.isConnected ? member.isReady : undefined,
            status: viewingResults ? <>
              <span className="sr-only">{playText.viewingResults}</span>
              <span className="sh-review-dots" aria-hidden="true" title={playText.viewingResults}>
                <span>.</span><span>.</span><span>.</span>
              </span>
            </> : !member.isConnected ? labels.reconnecting : member.isReady ? labels.ready : labels.notReady,
            onProfile: member.userId !== user.id ? () => setProfileId(member.userId) : undefined,
          }
        })} language={language} facingSeatId={user.id} seating>
          <PolicyTable language={language} state={{
            board: secretHitlerBoardForPlayerCount(room.players.length),
            policies: { liberal: 0, fascist: 0 }, electionTracker: 0, power: null,
            deckCount: SECRET_HITLER_STARTING_POLICIES.liberal + SECRET_HITLER_STARTING_POLICIES.fascist, discardCount: 0,
          }} />
        </GameTable>
        <RoleSetupSummary playerCount={room.players.length} language={language} />
      </section>}
      {!accountPageOpen && <GameRoomDock open={panel !== null} onClose={closePanel} pinned={pin.pinned}>
        {game && <GameRoomDockButton label={playText.history} icon={Clock3} open={panel === 'history'} controls={historyId} onClick={() => togglePanel('history')} />}
        <RoomChat key={room.id} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('chat')}
          readOnlyReason={chatReadOnly ? text.activeChatReadOnly : undefined}
          profileMemberIds={new Set(peers.map(({ userId }) => userId))} onOpenProfile={setProfileId} endEarlyPassedMessage={playText.aborted} />
        {game && panel === 'history' && <section id={historyId} aria-labelledby={`${historyId}-title`}
          className="game-room-dock-panel sh-history-panel absolute right-0 bottom-full mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-line bg-canvas shadow-2xl">
          <header className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1">
            <h2 id={`${historyId}-title`} className="m-0 text-sm font-semibold">{playText.history}</h2>
            <div className="flex items-center gap-1">
              <GameRoomDockPinButton language={language} pin={pin} />
              <GameRoomDockCloseButton label={labels.close} onClose={closePanel} />
            </div>
          </header>
          <MatchHistory key={game.matchId} game={game} language={language} />
        </section>}
      </GameRoomDock>}
      {!accountPageOpen && endEarly.dialogs}
      {!accountPageOpen && profileMember && <PlayerProfileDialog key={profileMember.userId} member={profileMember} language={language}
        roomPath={`${SECRET_HITLER_ROOM_PATH}/${room.id}`} onClose={() => setProfileId(undefined)}
        hostTransfer={isHost ? { socket, roomId: room.id, disabled: !ready || busy } : undefined} />}
      {!accountPageOpen && dialog === RoomEvents.UPDATE && isHost && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? messages.cancel : key === 'firstPlayerMode' || key === 'firstPlayerModeHelp' ? text[key] : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers} playerCounts={SECRET_HITLER_PLAYER_COUNTS} playerCountDropdown
        firstPlayerOptions={secretHitlerFirstPresidentOptions(language)} isPrivate={room.isPrivate} minPlayers={room.currentPlayers}
        seatOrderText={roomSeatText[language]}
        spectatorRolesLabel={text.spectatorRoles}
        paceSettings={{ language, options: SECRET_HITLER_PACES, help: secretHitlerPaceHelp[language] }}
        currentSettings={{ name: room.name, maxPlayers: room.maxPlayers, firstPlayerMode: firstPresident,
          seatOrder: room.seatOrder, allowSpectators: !!room.allowSpectators, spectatorCanSeeRoles: room.spectatorCanSeeRoles, pace }}
        spectators={room.spectators} isSpectator={isSpectator} pending={busy} disableSubmit={!ready} error={error}
        onClose={() => setDialog(undefined)} onSave={({ password, ...settings }, confirmRemoveSpectators) => void submit(RoomEvents.UPDATE, {
          ...settings, password, isPrivate: password === undefined ? undefined : !!password.trim(), confirmRemoveSpectators,
        })} />}
      {!accountPageOpen && dialog === RoomEvents.LEAVE && <LeaveRoomDialog
        message={error || (game?.canRequestEndEarly ? playText.leaveLosesMatch : translateRoom(language, 'leaveConfirm'))}
        leaveLabel={labels.leaveRoom} cancelLabel={messages.cancel} disabled={!ready || busy} isPending={() => pending.current}
        onClose={() => setDialog(undefined)} onConfirm={() => void submit(RoomEvents.LEAVE)} />}
    </>
  )
}

function mergeMatchSnapshot(previous: MatchSnapshot | undefined, payload: SecretHitlerStatePayload, socketId: string): MatchSnapshot {
  const sameConnection = previous?.socketId === socketId && previous.roomId === payload.roomId
  if (sameConnection && previous.state && payload.state?.matchId === previous.state.matchId && payload.state.revision <= previous.state.revision) {
    return previous
  }
  const fresh = !!(sameConnection && payload.state?.revision === 0 && previous.state?.matchId !== payload.state.matchId)
  const timer = payload.state?.timer && { ...payload.state.timer, endsAt: Date.now() + payload.state.timer.remainingMs }
  return { ...payload, state: payload.state && { ...payload.state, timer }, socketId, fresh }
}
