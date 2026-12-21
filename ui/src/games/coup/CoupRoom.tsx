import { Bot, Clock3, Eye, EyeOff, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { DEFAULT_ROOM_SEAT_ORDER } from '../../../../shared/room-seats.mjs'
import { COUP_FIRST_PLAYER_MODES, COUP_PACES, COUP_PLAYER_COUNTS } from '../../../../shared/coup-room.mjs'
import { COUP_ROLES, CoupGameEvents, type CoupChoice, type CoupGameCommand, type CoupGameReply, type CoupStartRequest, type CoupStatePayload } from '../../../../shared/coup-game.mjs'
import { GameRoomDock, GameRoomDockButton, GameRoomDockCloseButton, GameRoomDockPinButton } from '../../components/GameRoomDock'
import { LeaveRoomDialog } from '../../components/LeaveRoomDialog'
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
import { roomToast } from '../../realtime/roomToast'
import type { RoomChatActivity } from '../../realtime/useRoomSession'
import { CoupResources } from './CoupLobby'
import { CoupMatch, CoupMatchHistory, CoupMatchResult } from './CoupMatch'
import { CoupPhasePanel, CoupTable } from './GameTable'
import { coupFirstPlayerOptions, coupMatchText, coupRoomError, coupRoomText } from './i18n'
import { COUP_LOBBY_PATH, COUP_ROOM_PATH } from './paths'
import type { CoupPlayerView } from './PlayerArea'
import { isChallengeInfluenceLoss } from './pieces'
import { useCoupPlay, type CoupRoomDetail } from './playContext'
import { useCoupFeedback } from './useCoupFeedback'

type RoomCommand = typeof RoomEvents.UPDATE | typeof RoomEvents.LEAVE | typeof RoomEvents.SET_ROLE | typeof RoomEvents.READY
type MatchSnapshot = CoupStatePayload & { socketId: string }
const exitOptions = { replace: true, state: { skipAutoResume: true } }
const iconButtonClass = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink'

export default function CoupRoom({ chatActivity, accountPageOpen }: {
  chatActivity: RoomChatActivity
  accountPageOpen: boolean
}) {
  const { roomId } = useParams()
  const { socket, connection, user, language } = useCoupPlay()
  const navigate = useNavigate()
  const labels = roomLobbyText[language]
  const text = coupRoomText[language]
  const play = coupMatchText[language]
  const messages = translations[language]
  const [snapshot, setSnapshot] = useState<{ socketId: string; room: CoupRoomDetail }>()
  const [matchSnapshot, setMatchSnapshot] = useState<MatchSnapshot>()
  const [visibleInfluenceMatchId, setVisibleInfluenceMatchId] = useState<string>()
  const [retry, setRetry] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [dialog, setDialog] = useState<'settings' | 'leave'>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const statePush = useRef(0)
  const [profileId, setProfileId] = useState<string>()
  const { panel, closePanel, togglePanel, pin } = useGameRoomDock()
  const historyId = useId()
  const room = snapshot?.room.id === roomId ? snapshot?.room : undefined
  const match = matchSnapshot?.roomId === roomId ? matchSnapshot : undefined
  const game = match?.state
  const ready = !!room && connection === 'connected' && snapshot?.socketId === socket.id && !syncFailed
  const matchReady = ready && !!match && match.socketId === socket.id
  const roomReady = room?.status === 'waiting' ? ready : matchReady
  const living = game?.seats.some(seat => seat.userId === user.id && !seat.eliminated)
  const botMatch = game?.seats.some(({ isBot }) => isBot)
  const seated = room?.players.some(({ userId }) => userId === user.id)
  const feedback = useCoupFeedback(game, matchReady && !accountPageOpen ? socket.id : undefined, user.id)
  const hasPrivateDialog = !!(game?.choice && ('slots' in game.choice || game.choice.phase === 'exchange') &&
    !isChallengeInfluenceLoss(game.choice))
  const endEarly = useRoomEndEarly({
    socket, language, roomId, eligible: !!(living || (botMatch && seated)) && room?.status === 'in-progress' &&
      !!game && game.seats.filter(seat => !seat.eliminated).length > 1 && !game.result,
    ready: matchReady, blocked: !!dialog || !!profileId || accountPageOpen || hasPrivateDialog,
    question: botMatch ? play.botEndQuestion : play.endQuestion, passedMessage: play.aborted,
  })

  const receiveGame = useCallback((payload: CoupStatePayload, socketId: string) => {
    if (payload.roomId !== roomId) return
    const { state } = payload
    const timer = state?.timer
    const localTimer = timer && typeof timer.remainingMs === 'number'
      ? { ...timer, endsAt: Date.now() + timer.remainingMs }
      : timer
    setMatchSnapshot(previous => {
      const current = previous?.socketId === socketId && previous.roomId === payload.roomId ? previous.state : null
      if (state && current?.matchId === state.matchId && current.revision >= state.revision) return previous
      return { ...payload, state: state && { ...state, timer: localTimer ?? null }, socketId }
    })
  }, [roomId])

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
      if (removedId === roomId) void navigate(COUP_LOBBY_PATH, exitOptions)
    }

    function receiveMatch(payload: CoupStatePayload) {
      if (!socket.id || payload.roomId !== roomId) return
      statePush.current++
      receiveGame(payload, socket.id)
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
    socket.on(CoupGameEvents.STATE, receiveMatch)
    socket.on(RoomEvents.LEFT, left)
    socket.on('connect', resume)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      snapshots.forEach(event => socket.off(event, receive))
      removals.forEach(event => socket.off(event, removed))
      socket.off(CoupGameEvents.STATE, receiveMatch)
      socket.off(RoomEvents.LEFT, left)
      socket.off('connect', resume)
    }
  }, [navigate, receiveGame, retry, roomId, socket])

  async function refreshMatch(socketId: string) {
    const seenPush = statePush.current
    try {
      const reply: CoupGameReply<CoupStatePayload> = await socket.timeout(5_000).emitWithAck(CoupGameEvents.REQUEST_STATE, { roomId })
      if (!socket.connected || socket.id !== socketId || seenPush !== statePush.current) return
      if (reply.ok) receiveGame(reply, socketId)
      else if (reply.code === 'NOT_IN_ROOM') void navigate(COUP_LOBBY_PATH, exitOptions)
      else setSyncFailed(true)
    } catch {
      if (socket.id === socketId && seenPush === statePush.current) setSyncFailed(true)
    }
  }

  async function submitGame(command: CoupChoice | 'start' | 'start-with-bots' | 'return') {
    const socketId = socket.id
    const starting = command === 'start' || command === 'start-with-bots'
    if (!roomId || !socketId || !socket.connected || pending.current || accountPageOpen) return
    if (starting ? !ready || room?.status !== 'waiting' || game : !matchReady || !game) return
    if (typeof command !== 'string' && !game?.choice) return
    pending.current = true
    setBusy(true)
    const report = (message: string) => {
      if (typeof command === 'string') roomToast(message, 'error')
      else toast.error(message, { position: 'bottom-right' })
    }
    try {
      let reply: CoupGameReply
      if (starting) {
        const payload: CoupStartRequest = { roomId, fillBots: command === 'start-with-bots' }
        reply = await socket.timeout(5_000).emitWithAck(CoupGameEvents.START, payload)
      } else if (game) {
        const payload: CoupGameCommand = command === 'return'
          ? { roomId, matchId: game.matchId, action: { type: 'return-to-waiting' } }
          : { roomId, matchId: game.matchId, decisionId: game.decisionId, commandId: crypto.randomUUID(), action: command }
        reply = await socket.timeout(5_000).emitWithAck(CoupGameEvents.ACTION, payload)
      } else return
      if (socket.id !== socketId) return
      if (reply.ok) {
        if (command !== 'return' && !starting && command.type === 'pass') feedback.playSelection()
        return
      }
      report(starting ? (play.startIssues as Record<string, string>)[reply.code] ?? coupRoomError(language, reply.code)
        : reply.code === 'TIME_EXPIRED' ? play.expired : play.rejected)
      await refreshMatch(socketId)
    } catch {
      if (socket.id !== socketId) return
      await refreshMatch(socketId)
      if (socket.id === socketId) report(labels.roomRequestTimeout)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  async function submit(command: RoomCommand, settings?: object) {
    if (!roomReady || pending.current) return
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
        void navigate(COUP_LOBBY_PATH, exitOptions)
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
  const showInfluence = !!game && isSpectator && visibleInfluenceMatchId === game.matchId
  const influenceLabel = showInfluence ? play.hideInfluence : play.showInfluence
  const isHost = room.hostUserId === user.id
  const firstPlayer = room.firstPlayerMode ?? COUP_FIRST_PLAYER_MODES[0]
  const seatOrder = room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER
  const members = [...room.players, ...room.spectators]
  const profile = members.find(member => member.userId === profileId)
  const startHint = room.startIssue ? (play.startIssues as Record<string, string>)[room.startIssue] : undefined
  const openSeats = room.maxPlayers - room.currentPlayers
  const showBotStart = room.testBotsEnabled && isHost && room.status === 'waiting' && openSeats > 0
  const botStartHint = room.botStartIssue ? (play.startIssues as Record<string, string>)[room.botStartIssue] : play.fillBotSeats(openSeats)
  const botCount = game?.seats.filter(({ isBot }) => isBot).length ?? 0
  const waitingSeats = room.players.map((member): CoupPlayerView => {
    const seatStatus = !member.isConnected ? labels.reconnecting : room.reviewingUserIds.includes(member.userId) ? play.reviewing
      : member.userId === room.hostUserId ? labels.host : undefined
    return {
      id: member.userId, name: member.displayName, avatarId: member.avatarId, seatStatus,
      isReady: seatStatus === undefined ? member.isReady : undefined,
      onOpenProfile: () => setProfileId(member.userId),
    }
  })
  const timer = matchReady && game?.timer ? {
    id: game.timer.id,
    timing: game.timer,
    sound: feedback.soundEnabled && game.timer.ownsClock && !accountPageOpen ? { socket, roomId: room.id } : undefined,
  } : undefined

  return (
    <>
      <StandardRoomHeader status={room.status} roomName={room.name} roomHost={room.hostUsername} isPrivate={room.isPrivate}
        invite={{ lobbyPath: COUP_LOBBY_PATH, roomId: room.id, token: room.inviteToken }}
        language={language} currentPlayers={room.currentPlayers + (room.status === 'in-progress' ? botCount : 0)} maxPlayers={room.maxPlayers}
        isHost={isHost} isSpectator={isSpectator} spectators={room.spectators} myPlayerId={user.id}
        settings={{ allowSpectators: !!room.allowSpectators, firstPlayerLabel: text.firstPlayer[firstPlayer].label, seatOrder, pace: room.pace }}
        canPlay={room.currentPlayers < room.maxPlayers} amIReady={player?.isReady} disabled={!roomReady || busy}
        canStartGame={room.startIssue === null && !game} startDisabledHint={startHint}
        resources={(actions) => <CoupResources roomActions={actions} />} seatShuffle={{ socket, roomId: room.id }}
        gameProgress={game && <div className="flex items-center gap-2">
          <button type="button" className={iconButtonClass}
            aria-pressed={feedback.soundEnabled} aria-label={play.sound} title={play.sound} onClick={feedback.toggleSound}>
            {feedback.soundEnabled ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
          </button>
          {matchReady && isSpectator && <button type="button" className={iconButtonClass}
            aria-pressed={showInfluence} aria-label={influenceLabel} title={influenceLabel}
            onClick={() => setVisibleInfluenceMatchId(showInfluence ? undefined : game.matchId)}>
            {showInfluence ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
          </button>}
        </div>}
        additionalProgress={showBotStart && <button type="button" className="secondary-button inline-flex items-center gap-2"
          title={botStartHint} disabled={!roomReady || busy || room.botStartIssue !== null}
          onClick={() => void submitGame('start-with-bots')}><Bot size={17} aria-hidden="true" />{play.playWithBots}</button>}
        onOpenProfile={setProfileId} onLeave={() => openDialog('leave')} onSettings={() => openDialog('settings')}
        onSwitchRole={room.allowSpectators ? () => void submit(RoomEvents.SET_ROLE, { role: isSpectator ? 'player' : 'spectator' }) : undefined}
        onReady={player && room.status === 'waiting' ? () => void submit(RoomEvents.READY, { isReady: !player.isReady }) : undefined}
        onStartGame={room.status === 'waiting' ? () => void submitGame('start') : undefined} onEndEarly={endEarly.onEndEarly}
        t={key => translateRoom(language, key)} />

      {room.status !== 'waiting' && !matchReady && <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-5">
        <p role="status" className="text-sm text-muted">{syncFailed ? labels.roomRequestTimeout : labels.roomConnecting}</p>
        {syncFailed && <button type="button" className="secondary-button" onClick={() => setRetry(value => value + 1)}>{messages.retry}</button>}
      </div>}
      {game && matchReady ? <CoupMatch key={game.matchId} game={game} userId={user.id} language={language}
        isSpectator={isSpectator}
        hideSpectatorInfluence={isSpectator && !showInfluence}
        disabled={busy || accountPageOpen} showPrivate={!accountPageOpen} timer={timer} cue={feedback.cue} onSelect={feedback.playSelection}
        onAction={choice => void submitGame(choice)} /> : room.status !== 'in-progress' && (
        <div className="room-ui mx-auto w-full max-w-7xl px-3 pt-3 pb-24 sm:px-5">
          <CoupTable language={language} courtCount={COUP_ROLES.length * 3}
            seats={waitingSeats} localPlayerId={player?.userId}
            status={<CoupPhasePanel title={room.status === 'finished' ? play.reviewing : labels.waiting} />} />
        </div>
      )}

      {!accountPageOpen && <GameRoomDock open={panel !== null} onClose={closePanel} pinned={pin.pinned}>
        {game && <GameRoomDockButton label={play.history} icon={Clock3} open={panel === 'history'} controls={historyId}
          onClick={() => togglePanel('history')} />}
        <RoomChat key={room.id} socket={socket} language={language} roomId={room.id} userId={user.id}
          open={panel === 'chat'} pin={pin} chatActivity={chatActivity} onToggle={() => togglePanel('chat')}
          readOnlyReason={isSpectator && room.status === 'in-progress' ? text.spectatorChatReadOnly : undefined}
          profileMemberIds={new Set(members.map(member => member.userId))} onOpenProfile={setProfileId} endEarlyPassedMessage={play.aborted} />
        {game && panel === 'history' && <section id={historyId} aria-labelledby={`${historyId}-title`}
          className="game-room-dock-panel absolute right-0 bottom-full mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-line bg-canvas shadow-2xl">
          <header className="flex items-center justify-between border-b border-line px-3 py-1">
            <h2 id={`${historyId}-title`} className="m-0 text-sm font-semibold">{play.history}</h2>
            <div className="flex gap-1">
              <GameRoomDockPinButton language={language} pin={pin} />
              <GameRoomDockCloseButton label={labels.close} onClose={closePanel} />
            </div>
          </header>
          <CoupMatchHistory key={game.matchId} game={game} language={language} />
        </section>}
      </GameRoomDock>}
      {!accountPageOpen && endEarly.dialogs}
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
        message={error || (living && !game?.result ? play.leaveMatch : translateRoom(language, 'leaveConfirm'))}
        leaveLabel={labels.leaveRoom} cancelLabel={messages.cancel}
        disabled={!roomReady || busy} isPending={() => pending.current}
        onClose={() => setDialog(undefined)} onConfirm={() => void submit(RoomEvents.LEAVE)} />}
      {!accountPageOpen && matchReady && game?.result && <CoupMatchResult game={game} language={language} disabled={busy}
        onReturn={() => void submitGame('return')} />}
    </>
  )
}
