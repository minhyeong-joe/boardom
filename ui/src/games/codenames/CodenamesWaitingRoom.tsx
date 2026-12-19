import { CircleCheck, Clock3, HatGlasses, Languages, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { roomToast } from '../../realtime/roomToast'
import { CodenamesGameEvents, CodenamesSpymasterChatEvents, type CodenamesAction, type CodenamesGameView } from '../../../../shared/codenames-game.mjs'
import {
  CODENAMES_FIRST_TURNS, CODENAMES_PACES, CODENAMES_PLAYER_COUNTS, CODENAMES_STARTED_EVENT,
  CODENAMES_WAITING_EVENT, codenamesAutomatedTeam, codenamesStartIssue, type CodenamesWaitingAction,
} from '../../../../shared/codenames-room.mjs'
import { GameRoomDock, GameRoomDockButton, GameRoomDockCloseButton, GameRoomDockPinButton } from '../../components/GameRoomDock'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
import { PlayerProfileDialog } from '../../components/PlayerProfileDialog'
import { RoomChat } from '../../components/RoomChat'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { StandardRoomHeader, type RoomHeaderLabel } from '../../components/StandardRoomHeader'
import { useGameRoomDock } from '../../components/useGameRoomDock'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { translateRoom } from '../../i18n/roomText'
import { translations } from '../../i18n/translations'
import { RoomEvents } from '../../realtime/roomEvents'
import type { RoomChatActivity } from '../../realtime/useRoomSession'
import { CodenamesResources } from './CodenamesLobby'
import { CodenamesGameStatus, CodenamesMatch } from './components/CodenamesMatch'
import { CodenamesHistory } from './components/CodenamesHistory'
import { CodenamesTeams } from './components/CodenamesTeams'
import { codenamesLobbyText, codenamesMatchText, codenamesPaceHelp, codenamesPlayText, codenamesRoomError, codenamesWaitingText, codenamesWordLanguageNames, codenamesWordListOptions } from './i18n'
import { CODENAMES_LOBBY_PATH, CODENAMES_ROOM_PATH, useCodenamesPlay, type CodenamesRoomDetail } from './playContext'
import { useCodenamesSound } from './useCodenamesSound'
import { useCodenamesEndEarly } from './useCodenamesEndEarly'

type RoomResponse = { ok: true; roomDetail: CodenamesRoomDetail } | { ok: false; code: string }

export default function CodenamesWaitingRoom({ chatActivity, accountPageOpen }: {
  chatActivity: RoomChatActivity
  accountPageOpen: boolean
}) {
  const { roomId } = useParams()
  const { socket, user, language, connection } = useCodenamesPlay()
  const navigate = useNavigate()
  const messages = translations[language]
  const labels = { ...roomLobbyText[language], ...codenamesLobbyText[language] }
  const waitingLabels = codenamesWaitingText[language]
  const soundLabel = codenamesPlayText[language].gameSound
  const t = (key: RoomHeaderLabel) => key === 'firstPlayerMode' ? labels.firstPlayerMode : translateRoom(language, key)
  const [snapshot, setSnapshot] = useState<{ socketId: string; room: CodenamesRoomDetail }>()
  const [gameSnapshot, setGameSnapshot] = useState<{ socketId: string; game: CodenamesGameView }>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [activeDialog, setActiveDialog] = useState<'settings' | 'leave'>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { panel, closePanel, togglePanel, pin } = useGameRoomDock()
  const [profileMemberId, setProfileMemberId] = useState<string>()
  const historyId = useId()
  const pending = useRef(false)
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const game = gameSnapshot?.game.roomId === roomId ? gameSnapshot?.game : undefined
  const spymasterMatchId = room?.status === 'in-progress' && game && game.phase !== 'game-over' &&
    room.players.some(({ userId }) => userId === user.id) &&
    game.players.some(({ userId, role }) => userId === user.id && role === 'spymaster') ? game.matchId : undefined
  const ready = !!room && connection === 'connected' && snapshot?.socketId === socket.id && !syncFailed
  const matchReady = ready && gameSnapshot?.socketId === socket.id
  const sound = useCodenamesSound(game, gameSnapshot?.socketId, user.id, matchReady && !accountPageOpen)
  const endEarly = useCodenamesEndEarly(roomId,
    room?.status === 'in-progress' && !!game && game.phase !== 'game-over' && !game.terminalReveal
      && room.players.some((member) => member.userId === user.id),
    matchReady, accountPageOpen || !!activeDialog,
  )
  const returnToLobby = () => navigate(CODENAMES_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })

  useEffect(() => {
    if (panel === 'spymaster-chat' && !spymasterMatchId) closePanel()
  }, [closePanel, panel, spymasterMatchId])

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
    function receiveGame({ roomId: gameRoomId, state }: { roomId: string; state: CodenamesGameView | null }) {
      if (gameRoomId === requestedRoomId) {
        const timer = state?.timer && { ...state.timer, endsAt: Date.now() + state.timer.remainingMs }
        setGameSnapshot(state && socket.id ? { game: { ...state, timer }, socketId: socket.id } : undefined)
      }
    }
    socket.on('connect', resume)
    socket.on(CodenamesGameEvents.STATE, receiveGame)
    socket.on(RoomEvents.JOINED, receive)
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
      socket.off(CodenamesGameEvents.STATE, receiveGame)
      socket.off(RoomEvents.JOINED, receive)
      socket.off(RoomEvents.UPDATED, receive)
      socket.off(RoomEvents.LEFT, memberLeft)
      socket.off(RoomEvents.REPLACED, removed)
      socket.off(RoomEvents.KICKED, removed)
      socket.off(RoomEvents.SPECTATING_DISABLED, removed)
      socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    }
  }, [navigate, retry, roomId, socket])

  useEffect(() => {
    function gameStarted({ roomId: startedRoomId }: { roomId: string }) {
      if (startedRoomId === roomId) roomToast(waitingLabels.gameStarted, 'success')
    }
    socket.on(CODENAMES_STARTED_EVENT, gameStarted)
    return () => { socket.off(CODENAMES_STARTED_EVENT, gameStarted) }
  }, [roomId, socket, waitingLabels.gameStarted])

  async function submit(
    event: typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE | typeof RoomEvents.SET_ROLE | typeof CODENAMES_WAITING_EVENT | typeof CodenamesGameEvents.ACTION,
    settings?: object,
  ) {
    if (!ready || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    const showError = (message: string) => {
      if (event === RoomEvents.UPDATE || event === RoomEvents.LEAVE) setError(message)
      else if (event === CodenamesGameEvents.ACTION) toast.error(message, { position: 'top-right' })
      else roomToast(message, 'error')
    }
    try {
      const result: { ok: boolean; code?: string } = await socket.timeout(5_000).emitWithAck(event, { ...settings, roomId })
      if (result.ok || (event === RoomEvents.LEAVE && result.code === 'NOT_IN_ROOM')) {
        if (event === RoomEvents.UPDATE || event === RoomEvents.LEAVE) setActiveDialog(undefined)
        if (event === RoomEvents.LEAVE) void returnToLobby()
      } else {
        showError(codenamesRoomError(language, result.code ?? 'default'))
      }
    } catch {
      showError(labels.roomRequestTimeout)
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
    <div className="mx-auto mt-6 w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-paper p-4">
      <p role="status">{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
      {syncFailed && <button type="button" className="secondary-button mr-2" onClick={() => setRetry(retry + 1)}>{messages.retry}</button>}
      <Link className="game-back-link" state={{ skipAutoResume: true }} to={CODENAMES_LOBBY_PATH}>{labels.backToLobby}</Link>
    </div>
  )

  const firstTurn = room.firstPlayerMode ?? 'randomized'
  const pace = room.pace ?? CODENAMES_PACES[0]
  const isHost = room.hostUserId === user.id
  const isSpectator = room.spectators.some(({ userId }) => userId === user.id)
  const spectatorChatReadOnly = isSpectator && room.status === 'in-progress'
  const player = room.players.find(({ userId }) => userId === user.id)
  const reviewing = room.reviewingUserIds?.includes(user.id) ?? false
  const waiting = !reviewing && room.status !== 'in-progress'
  const wordLanguage = (waiting ? room.wordLanguage : game?.wordLanguage ?? room.wordLanguage) ?? 'en'
  const wordLanguageName = codenamesWordLanguageNames[wordLanguage]
  const roomOpen = room.status === 'waiting' && !reviewing
  const automatedTeam = codenamesAutomatedTeam(room.players, room.duetTestEnabled)
  const issue = room.status === 'finished' ? 'WAITING_FOR_RETURNS'
    : codenamesStartIssue(room.players, room.maxPlayers, room.hostUserId, room.duetTestEnabled)
  const members = [...room.players, ...room.spectators]
  const profileMemberIds = new Set(members.filter((member) => member.userId !== user.id).map((member) => member.userId))
  const profileMember = members.find(({ userId }) => userId === profileMemberId)
  const waitingAction = (action: CodenamesWaitingAction) => { void submit(CODENAMES_WAITING_EVENT, action) }
  const gameAction = (action: CodenamesAction) => {
    if (!game || !matchReady) return
    if (action.type === 'clue-draft') {
      socket.timeout(5_000).emit(CodenamesGameEvents.ACTION, { roomId: room.id, matchId: game.matchId, action }, () => {})
    } else {
      void submit(CodenamesGameEvents.ACTION, { matchId: game.matchId, action })
    }
  }

  return (
    <>
      <StandardRoomHeader
        status={reviewing ? 'finished' : waiting ? 'waiting' : 'in-progress'}
        roomName={room.name}
        roomHost={room.hostUsername}
        language={language}
        currentPlayers={room.currentPlayers}
        maxPlayers={room.maxPlayers}
        invite={{ lobbyPath: CODENAMES_LOBBY_PATH, roomId: room.id, token: room.inviteToken }}
        isPrivate={room.isPrivate}
        isHost={isHost}
        isSpectator={isSpectator}
        spectators={room.allowSpectators ? room.spectators : undefined}
        myPlayerId={user.id}
        settings={{
          pace,
          allowSpectators: !!room.allowSpectators,
          firstPlayerLabel: labels.firstTurns[firstTurn].label,
          language: { label: messages.language, code: wordLanguage, name: wordLanguageName },
        }}
        canPlay={room.currentPlayers < room.maxPlayers}
        canStartGame={issue === null}
        startDisabledHint={issue ? codenamesRoomError(language, issue) : undefined}
        amIReady={player?.isReady}
        disabled={!ready || busy}
        resources={(actions) => <CodenamesResources roomActions={actions} />}
        gameProgress={game ? <>
          <div className="flex w-full max-w-xl items-center justify-center gap-2">
            <CodenamesGameStatus game={game} language={language} />
            {game.phase !== 'game-over' && (
              <button type="button" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
                aria-label={soundLabel} title={soundLabel} aria-pressed={sound.enabled} onClick={sound.toggle}>
                {sound.enabled ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
              </button>
            )}
          </div>
          {endEarly.waiting && <span role="status" className="text-xs text-muted">{translateRoom(language, 'voteWaiting')}</span>}
        </> : null}
        idleIndicator={<span title={translateRoom(language, 'memberIdle')}>…</span>}
        onOpenProfile={setProfileMemberId}
        onSwitchRole={roomOpen && room.allowSpectators ? () => void submit(RoomEvents.SET_ROLE, { role: isSpectator ? 'player' : 'spectator' }) : undefined}
        onStartGame={waiting ? () => waitingAction({ action: 'start' }) : undefined}
        onReady={waiting && !isHost && player?.team ? () => waitingAction({ action: 'ready', isReady: !player.isReady }) : undefined}
        onSettings={roomOpen ? () => openDialog('settings') : undefined}
        onLeave={() => openDialog('leave')}
        onEndEarly={endEarly.onEndEarly}
        t={t}
      />
      <div className="room-ui mx-auto grid w-full max-w-5xl gap-4 px-2 pt-4 pb-20 sm:px-6 sm:pt-8">
        {waiting ? <>
          <p className="m-0 inline-flex justify-self-center items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-sm text-muted">
            <Languages size={15} aria-hidden="true" />{messages.language}
            <strong lang={wordLanguage} className="text-ink">{wordLanguageName}</strong>
          </p>
          <CodenamesTeams room={room} player={player} language={language} disabled={!ready || busy} onAction={waitingAction} onOpenProfile={setProfileMemberId} />
          {isHost && issue && <p role="status" className="m-0 text-center text-sm text-muted">{codenamesRoomError(language, issue)}</p>}
          {room.duetTestEnabled && !automatedTeam && <p className="m-0 text-center text-sm text-muted">{waitingLabels.duetTest}</p>}
          {!issue && <p role="status" className="m-0 inline-flex justify-self-center items-center gap-2 rounded-full border border-positive-line bg-positive-surface px-3 py-1.5 text-sm font-semibold text-positive">
            <CircleCheck size={16} aria-hidden="true" />{automatedTeam ? waitingLabels.duetReady : waitingLabels.allReady}
          </p>}
          <aside className="rounded-xl border border-info-line bg-info-surface p-3 text-sm text-ink sm:p-4">
            <h2 className="m-0 text-sm font-bold text-info">{waitingLabels.volunteer}</h2>
            <p className="mt-1 mb-0 leading-relaxed">
              {waitingLabels.volunteerHint(
                <span className="inline-grid size-6 place-items-center rounded-full border border-info-line align-middle text-info">
                  <HatGlasses size={15} aria-hidden="true" />
                  <span className="sr-only">{waitingLabels.volunteer}</span>
                </span>,
              )} {waitingLabels.spymasterSelection}
            </p>
          </aside>
        </> : game ? (
          <CodenamesMatch key={game.matchId} game={game} language={language} userId={user.id}
            disabled={!matchReady || busy} onAction={gameAction} profileMemberIds={profileMemberIds} onOpenProfile={setProfileMemberId}
            timerSound={sound.enabled && matchReady && !isSpectator ? { socket, roomId: room.id } : undefined}
            onReturn={game.phase === 'game-over' ? () => gameAction({ type: 'return-to-waiting' }) : undefined}
          />
        ) : (
          <div className="rounded-xl border border-line bg-paper p-5 text-center">
            <p role="status" className="m-0 font-semibold">{messages.loading}</p>
          </div>
        )}
        {syncFailed && <p role="alert" className="m-0 text-danger-red">{labels.roomRequestTimeout} <button type="button" className="secondary-button" onClick={() => setRetry(retry + 1)}>{messages.retry}</button></p>}
      </div>
      {!accountPageOpen && <GameRoomDock open={panel !== null} pinned={pin.pinned} onClose={closePanel}>
        <GameRoomDockButton label={waitingLabels.gameHistory} icon={Clock3} open={panel === 'history'} controls={historyId} onClick={() => togglePanel('history')} />
        <RoomChat key={room.id} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('chat')}
          profileMemberIds={profileMemberIds}
          onOpenProfile={setProfileMemberId}
          endEarlyPassedMessage={codenamesMatchText[language].endEarlyPassed}
          readOnlyReason={spectatorChatReadOnly ? waitingLabels.spectatorChatReadOnly
            : spymasterMatchId ? waitingLabels.spymasterRoomChatReadOnly : undefined}
        />
        {spymasterMatchId && <RoomChat key={spymasterMatchId} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'spymaster-chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('spymaster-chat')}
          profileMemberIds={profileMemberIds} onOpenProfile={setProfileMemberId}
          privateSession={{
            matchId: spymasterMatchId, events: CodenamesSpymasterChatEvents,
            title: waitingLabels.spymasterChat, visibility: waitingLabels.spymasterChatVisibility,
          }}
        />}
        {panel === 'history' && <section id={historyId} aria-labelledby={`${historyId}-title`}
          className="game-room-dock-panel absolute right-0 bottom-full mb-2 flex flex-col w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-canvas shadow-2xl">
          <header className="flex items-center justify-between border-b border-line px-3 py-1">
            <h2 id={`${historyId}-title`} className="m-0 text-sm font-semibold">{waitingLabels.gameHistory}</h2>
            <div className="flex items-center gap-1">
              <GameRoomDockPinButton language={language} pin={pin} />
              <GameRoomDockCloseButton label={labels.close} onClose={closePanel} />
            </div>
          </header>
          {game?.history.length ? <CodenamesHistory game={game} language={language} />
            : <p className="m-0 p-3 text-sm text-muted">{waitingLabels.noHistory}</p>}
        </section>}
      </GameRoomDock>}
      {!accountPageOpen && profileMember && <PlayerProfileDialog
        key={profileMember.userId} member={profileMember} language={language}
        hostTransfer={isHost && profileMember.userId !== user.id ? { socket, roomId: room.id, disabled: !ready || busy } : undefined}
        roomPath={`${CODENAMES_ROOM_PATH}/${room.id}`} onClose={() => setProfileMemberId(undefined)}
      />}
      {!accountPageOpen && activeDialog === 'settings' && isHost && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? messages.cancel : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers}
        spectatorRolesLabel={labels.spectatorRoles}
        currentSettings={{
          name: room.name, maxPlayers: room.maxPlayers, firstPlayerMode: firstTurn, pace,
          allowSpectators: room.allowSpectators ?? false, wordLanguage: room.wordLanguage,
          spectatorCanSeeRoles: room.spectatorCanSeeRoles,
        }}
        firstPlayerOptions={CODENAMES_FIRST_TURNS.map((value) => ({ value, ...labels.firstTurns[value] }))}
        playerCounts={CODENAMES_PLAYER_COUNTS}
        playerCountDropdown
        paceSettings={{ language, options: CODENAMES_PACES, help: codenamesPaceHelp[language] }}
        wordList={{ label: labels.wordList, options: codenamesWordListOptions }}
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
      {!accountPageOpen && activeDialog === 'leave' && <LeaveRoomDialog
        message={error || labels.leaveQuestion}
        leaveLabel={labels.leaveRoom}
        cancelLabel={messages.cancel}
        disabled={!ready || busy}
        isPending={() => pending.current}
        onClose={() => setActiveDialog(undefined)}
        onConfirm={() => void submit(RoomEvents.LEAVE)}
      />}
      {endEarly.dialogs}
    </>
  )
}
