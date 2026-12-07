import { ArrowLeft, Eye, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { MemberAvatar } from '../../components/MemberAvatar'
import { RoomEvents } from '../../realtime/roomEvents'
import { splendorLobbyText, splendorRoomError } from './i18n'
import { SplendorGameResources } from './SplendorGameResources'
import { SPLENDOR_LOBBY_PATH, useSplendorPlay, type RoomResult, type SplendorRoomDetail } from './playContext'

export default function SplendorWaitingRoom() {
  const { socket, user, language, connection } = useSplendorPlay()
  const { roomId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const labels = splendorLobbyText[language]
  const [room, setRoom] = useState<SplendorRoomDetail | null>(() =>
    state?.roomDetail?.id === roomId ? state.roomDetail : null)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    let mounted = true
    const returnToLobby = (code: string) => {
      toast.error(splendorRoomError(language, code), { position: 'top-right' })
      void navigate(SPLENDOR_LOBBY_PATH, { replace: true, state: { skipAutoResume: true } })
    }
    const update = ({ roomDetail }: { roomDetail: SplendorRoomDetail }) => {
      if (roomDetail.id === roomId) setRoom(roomDetail)
    }
    const memberLeft = (event: { roomId: string; roomDetail?: SplendorRoomDetail }) => {
      if (event.roomId !== roomId) return
      if (event.roomDetail) update({ roomDetail: event.roomDetail })
      else returnToLobby('NOT_IN_ROOM')
    }
    const roomError = ({ code }: { code: string }) => toast.error(splendorRoomError(language, code), { position: 'top-right' })
    const reconnecting = ({ userId }: { userId: string }) => setRoom((current) => current && ({
      ...current, players: current.players.map((player) =>
        player.userId === userId ? { ...player, isConnected: false } : player),
    }))
    const replaced = (event: { roomId: string }) => {
      if (event.roomId === roomId) returnToLobby('REPLACED')
    }
    const kicked = (event: { roomId: string }) => {
      if (event.roomId === roomId) returnToLobby('KICKED')
    }
    const spectatingDisabled = (event: { roomId: string }) => {
      if (event.roomId === roomId) returnToLobby('SPECTATING_DISABLED')
    }
    const resume = async () => {
      try {
        const result: RoomResult<{ roomDetail: SplendorRoomDetail }> =
          await socket.timeout(5_000).emitWithAck(RoomEvents.RESUME, { roomId })
        if (!mounted) return
        if (result.ok) update(result)
        else returnToLobby(result.code)
      } catch {
        if (mounted && socket.connected) toast.error(labels.roomRequestTimeout, { position: 'top-right' })
      }
    }

    socket.on(RoomEvents.JOINED, update)
    socket.on(RoomEvents.UPDATED, update)
    socket.on(RoomEvents.LEFT, memberLeft)
    socket.on(RoomEvents.ERROR, roomError)
    socket.on(RoomEvents.REPLACED, replaced)
    socket.on(RoomEvents.KICKED, kicked)
    socket.on(RoomEvents.SPECTATING_DISABLED, spectatingDisabled)
    socket.on(RoomEvents.PLAYER_RECONNECTING, reconnecting)
    socket.on('connect', resume)
    if (socket.connected) void resume()
    return () => {
      mounted = false
      socket.off(RoomEvents.JOINED, update)
      socket.off(RoomEvents.UPDATED, update)
      socket.off(RoomEvents.LEFT, memberLeft)
      socket.off(RoomEvents.ERROR, roomError)
      socket.off(RoomEvents.REPLACED, replaced)
      socket.off(RoomEvents.KICKED, kicked)
      socket.off(RoomEvents.SPECTATING_DISABLED, spectatingDisabled)
      socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting)
      socket.off('connect', resume)
    }
  }, [labels.roomRequestTimeout, language, navigate, roomId, socket])

  async function leave() {
    if (!socket.connected || leaving) return
    setLeaving(true)
    try {
      const result: RoomResult = await socket.timeout(5_000).emitWithAck(RoomEvents.LEAVE, { roomId })
      if (result.ok || result.code === 'NOT_IN_ROOM') {
        void navigate(SPLENDOR_LOBBY_PATH, { replace: true })
      } else {
        toast.error(splendorRoomError(language, result.code), { position: 'top-right' })
      }
    } catch {
      toast.error(labels.roomRequestTimeout, { position: 'top-right' })
    } finally {
      setLeaving(false)
    }
  }

  if (!room) return (
    <>
      <Link className="game-back-link" to={SPLENDOR_LOBBY_PATH}>
        <ArrowLeft size={18} aria-hidden="true" /> {labels.backToLobby}
      </Link>
      <p role="status">{labels.gameConnecting}</p>
    </>
  )

  const player = room.players.find((member) => member.userId === user.id)
  const spectator = room.spectators.some((member) => member.userId === user.id)
  const connected = connection === 'connected' && !leaving
  const role = player ? 'spectator' : 'player'
  const canSwitch = room.status === 'waiting' && (player
    ? room.allowSpectators
    : spectator && room.currentPlayers < room.maxPlayers)

  return (
    <article className="rounded-2xl border border-line bg-paper p-4 shadow-sm sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-sm font-semibold text-muted">{labels.waiting}</p>
          <h1 className="m-0! mt-1! wrap-anywhere text-left!">{room.name}</h1>
        </div>
        <button type="button" className="secondary-button inline-flex items-center gap-2" disabled={!connected} onClick={() => void leave()}>
          <LogOut size={18} aria-hidden="true" /> {labels.leaveRoom}
        </button>
      </header>
      <div className="mt-3"><SplendorGameResources /></div>
      <dl className="my-5 flex flex-wrap gap-x-8 gap-y-2 rounded-lg bg-surface p-3 text-sm">
        <div><dt className="font-semibold text-muted">{labels.firstPlayerMode}</dt><dd className="m-0">{labels.firstPlayerModes[room.firstPlayerMode ?? 'rotating']}</dd></div>
        <div><dt className="font-semibold text-muted">{labels.access}</dt><dd className="m-0">{room.isPublic ? labels.public : labels.private}</dd></div>
      </dl>
      <h2 className="text-lg font-bold">{labels.players} ({room.currentPlayers}/{room.maxPlayers})</h2>
      <ul className="m-0 grid list-none gap-2 p-0">
        {room.players.map((member) => (
          <li key={member.userId} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2 text-sm">
            <MemberAvatar avatarId={member.avatarId} size={28} />
            <span className="min-w-0 flex-1 wrap-anywhere font-semibold">{member.displayName}</span>
            {member.userId === room.hostUserId && <span className="text-muted">{labels.host}</span>}
            <span className={member.isConnected && member.isReady ? 'text-positive' : 'text-muted'}>
              {member.isConnected ? member.isReady ? labels.ready : labels.notReady : labels.reconnecting}
            </span>
          </li>
        ))}
      </ul>
      {room.spectators.length > 0 && <>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Eye size={18} aria-hidden="true" /> {labels.spectators}</h2>
        <ul className="flex list-none flex-wrap gap-3 p-0 text-sm">
          {room.spectators.map((member) => <li key={member.userId} className="inline-flex items-center gap-2"><MemberAvatar avatarId={member.avatarId} size={24} />{member.displayName}</li>)}
        </ul>
      </>}
      {(player || canSwitch) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {player && <button type="button" className="primary-button" aria-pressed={player.isReady} disabled={!connected}
            onClick={() => socket.emit(RoomEvents.READY)}>{player.isReady ? labels.notReady : labels.ready}</button>}
          {canSwitch && <button type="button" className="secondary-button" disabled={!connected}
            onClick={() => socket.emit(RoomEvents.SET_ROLE, { roomId, role })}>{player ? labels.switchToSpectator : labels.returnToPlay}</button>}
        </div>
      )}
    </article>
  )
}
