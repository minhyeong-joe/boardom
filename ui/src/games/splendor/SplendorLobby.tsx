import { RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { RoomLobbyList } from '../../components/RoomLobbyList'
import { ModalDialog } from '../../components/ModalDialog'
import { RoomSettingsDialog } from '../../components/RoomSettingsDialog'
import { translations } from '../../i18n/translations'
import { LobbyEvents, RoomEvents } from '../../realtime/roomEvents'
import { useRoomLobby } from '../../realtime/useRoomLobby'
import { splendorLobbyText, splendorRoomError } from './i18n'
import { SplendorGameResources } from './SplendorGameResources'
import {
  SPLENDOR_ROOM_PATH, useSplendorPlay, type RoomResult,
  type SplendorRoomDetail, type SplendorRoomInfo, type SplendorRoomSettings,
} from './playContext'

type RoomDialog = { kind: 'create' } | { kind: 'join'; room: SplendorRoomInfo }
type Command =
  | { event: typeof RoomEvents.CREATE; payload: SplendorRoomSettings }
  | { event: typeof RoomEvents.JOIN | typeof RoomEvents.RESUME; payload: { roomId: string; password?: string } }

export default function SplendorLobby() {
  const { socket, user, language, connection } = useSplendorPlay()
  const { rooms, membership, setMembership } = useRoomLobby<SplendorRoomInfo>(socket)
  const [dialog, setDialog] = useState<RoomDialog | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const activeLobby = useRef(false)
  const autoResumeAttempted = useRef(false)
  const navigate = useNavigate()
  const { state } = useLocation()
  const labels = splendorLobbyText[language]

  useEffect(() => {
    activeLobby.current = true
    return () => { activeLobby.current = false }
  }, [])

  const send = useCallback(async ({ event, payload }: Command, automatic = false, fromDialog = false) => {
    if (!socket.connected || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')

    function showError(message: string) {
      if (fromDialog) setError(message)
      else toast.error(message, { position: 'top-right' })
    }

    try {
      const result: RoomResult<{ roomDetail: SplendorRoomDetail }> = await socket.timeout(5_000).emitWithAck(event, payload)
      if (!activeLobby.current) return
      if (result.ok) {
        void navigate(`${SPLENDOR_ROOM_PATH}/${result.roomDetail.id}`, {
          replace: automatic, state: { roomDetail: result.roomDetail },
        })
        return
      }
      if (result.code === 'ALREADY_IN_ROOM' && result.roomId) {
        setDialog(null)
        setMembership({ id: result.roomId })
        return
      }
      if (event === RoomEvents.RESUME && result.code === 'NOT_IN_ROOM') setMembership(null)
      showError(splendorRoomError(language, result.code))
    } catch {
      if (!activeLobby.current) return
      showError(labels.roomRequestTimeout)
      if (socket.connected) socket.emit(LobbyEvents.GET_ROOMS)
    } finally {
      pending.current = false
      if (activeLobby.current) setBusy(false)
    }
  }, [labels.roomRequestTimeout, language, navigate, setMembership, socket])

  useEffect(() => {
    if (connection !== 'connected' || !membership || state?.skipAutoResume || autoResumeAttempted.current) return
    autoResumeAttempted.current = true
    void send({ event: RoomEvents.RESUME, payload: { roomId: membership.id } }, true)
  }, [connection, membership, send, state])

  function openDialog(next: RoomDialog) {
    setError('')
    setDialog(next)
  }

  return (
    <>
      <SplendorGameResources lobby />
      {membership && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-4">
          <p className="m-0 font-semibold">{labels.existingRoom}</p>
          <button type="button" className="secondary-button inline-flex items-center gap-2" disabled={busy || connection !== 'connected'}
            onClick={() => void send({ event: RoomEvents.RESUME, payload: { roomId: membership.id } })}>
            <RotateCcw size={16} aria-hidden="true" /> {labels.returnToRoom}
          </button>
        </div>
      )}
      <RoomLobbyList
        className="mt-3"
        rooms={rooms}
        language={language}
        connection={connection}
        busy={busy || !!membership}
        t={(key) => labels[key]}
        roomsAvailable={labels.roomsAvailable}
        firstPlayerLabel={(mode) => labels.firstPlayerModes[mode ?? 'rotating']}
        onCreate={() => openDialog({ kind: 'create' })}
        onJoin={(room) => room.isPublic
          ? void send({ event: RoomEvents.JOIN, payload: { roomId: room.id } })
          : openDialog({ kind: 'join', room })}
      />
      {dialog?.kind === 'create' && <RoomSettingsDialog
        defaultRoomName={labels.defaultRoomName(user.displayName ?? user.username)}
        t={(key) => key === 'cancel' ? translations[language].cancel : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers}
        firstPlayerOptions={(['rotating', 'randomized', 'loser-first'] as const).map((value) => ({
          value, label: labels.firstPlayerModes[value], description: labels.firstPlayerDescriptions[value],
        }))}
        pending={busy}
        disableSubmit={connection !== 'connected'}
        error={error}
        onClose={() => setDialog(null)}
        onSave={({ password, ...settings }) => {
          const privatePassword = password?.trim() ? password : undefined
          void send({
            event: RoomEvents.CREATE,
            payload: { ...settings, isPublic: privatePassword === undefined, password: privatePassword },
          }, false, true)
        }}
      />}
      {dialog?.kind === 'join' && <JoinRoomDialog
        room={dialog.room}
        busy={busy}
        error={error}
        connected={connection === 'connected'}
        onClose={() => setDialog(null)}
        onJoin={(password) => void send({
          event: RoomEvents.JOIN, payload: { roomId: dialog.room.id, password },
        }, false, true)}
      />}
    </>
  )
}

function JoinRoomDialog({ room, busy, error, connected, onClose, onJoin }: {
  room: SplendorRoomInfo
  busy: boolean
  error: string
  connected: boolean
  onClose: () => void
  onJoin: (password: string) => void
}) {
  const { language } = useSplendorPlay()
  const labels = splendorLobbyText[language]
  const titleId = useId()

  return (
    <ModalDialog titleId={titleId} onClose={onClose} dismissible={!busy}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-paper p-5 text-ink shadow-lg backdrop:bg-black/60 sm:p-6">
      <h2 id={titleId} className="m-0 text-xl font-bold">{labels.joinRoom}</h2>
      <p className="mt-1 mb-0 wrap-anywhere text-muted">{room.name}</p>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (connected && !busy) onJoin(String(new FormData(event.currentTarget).get('password') ?? ''))
      }} className="mt-4 grid gap-4">
        <label className="grid gap-1 text-sm font-semibold">
          {labels.password}
          <input name="password" type="password" className="w-full rounded-lg border border-field-line bg-field px-3 py-2 text-ink"
            autoComplete="off" required autoFocus />
        </label>
        {error && <p role="alert" className="m-0 text-sm text-danger-red">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>{translations[language].cancel}</button>
          <button type="submit" className="primary-button" disabled={!connected || busy}>{labels.joinRoom}</button>
        </div>
      </form>
    </ModalDialog>
  )
}
