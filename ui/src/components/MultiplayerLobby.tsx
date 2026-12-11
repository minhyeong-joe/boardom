import { ReturnToRoomButton } from './ReturnToRoomButton'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { RoomLobbyList } from './RoomLobbyList'
import { ModalDialog } from './ModalDialog'
import { RoomSettingsDialog, type RoomSettingsDialogProps } from './RoomSettingsDialog'
import type { ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import type { GameConnection } from '../realtime/useGameConnection'
import type { roomLobbyText } from '../i18n/roomLobbyText'
import { translations, type Language } from '../i18n/translations'
import { RoomEvents } from '../realtime/roomEvents'
import { refreshLobbyRooms, useAutoResumeRoom, useLobbyRoomCommand } from '../realtime/useLobbyRoomCommand'
import { useRoomLobby, type LobbyRoom } from '../realtime/useRoomLobby'

type RoomDialog<Room> = { kind: 'create' } | { kind: 'join'; room: Room }
type RoomResult = { ok: true; roomDetail: LobbyRoom } | { ok: false; code: string; roomId?: string }
type Command =
  | { event: typeof RoomEvents.CREATE; payload: object }
  | { event: typeof RoomEvents.JOIN | typeof RoomEvents.RESUME; payload: { roomId: string; password?: string } }

export function MultiplayerLobby<Mode extends string>({
  socket, language, connection, displayName, roomPath, labels, roomError,
  defaultFirstPlayerMode, firstPlayerOptions, playerCounts, playerCountDropdown, wordList, maxScoreOptions, resources,
}: {
  socket: Socket
  language: Language
  connection: GameConnection
  displayName: string
  roomPath: string
  labels: typeof roomLobbyText.en & { firstPlayerMode: string; firstPlayerModeHelp: string }
  roomError: (code: string) => string
  defaultFirstPlayerMode: Mode
  firstPlayerOptions: RoomSettingsDialogProps<Mode>['firstPlayerOptions']
  playerCounts?: readonly number[]
  playerCountDropdown?: boolean
  wordList?: RoomSettingsDialogProps<Mode>['wordList']
  maxScoreOptions?: RoomSettingsDialogProps<Mode>['maxScoreOptions']
  resources: ReactNode
}) {
  type Room = LobbyRoom<Mode>
  const { rooms, membership, setMembership } = useRoomLobby<Room>(socket)
  const [dialog, setDialog] = useState<RoomDialog<Room> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const activeLobby = useRef(false)
  const navigate = useNavigate()
  const { state } = useLocation()

  useEffect(() => {
    activeLobby.current = true
    return () => { activeLobby.current = false }
  }, [])

  const sendRoomCommand = useLobbyRoomCommand<RoomResult>(socket)
  const send = useCallback(({ event, payload }: Command, automatic = false, fromDialog = false) => {
    function showError(message: string) {
      if (fromDialog) setError(message)
      else toast.error(message, { position: 'top-right' })
    }

    return sendRoomCommand(event, payload, {
      onStart() {
        setBusy(true)
        setError('')
      },
      onResult(result) {
        if (!activeLobby.current) return
        if (result.ok) {
          void navigate(`${roomPath}/${result.roomDetail.id}`, {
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
        showError(roomError(result.code))
      },
      onTimeout() {
        if (!activeLobby.current) return
        showError(labels.roomRequestTimeout)
        refreshLobbyRooms(socket)
      },
      onFinish() {
        if (activeLobby.current) setBusy(false)
      },
    })
  }, [labels.roomRequestTimeout, navigate, roomError, roomPath, sendRoomCommand, setMembership, socket])

  useAutoResumeRoom(membership?.id, connection === 'connected' && !state?.skipAutoResume, (roomId) => {
    void send({ event: RoomEvents.RESUME, payload: { roomId } }, true)
  })

  function openDialog(next: RoomDialog<Room>) {
    setError('')
    setDialog(next)
  }

  return (
    <>
      {resources}
      {membership && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper p-4">
          <p className="m-0 font-semibold">{labels.existingRoom}</p>
          <ReturnToRoomButton
            className="secondary-button inline-flex items-center gap-2"
            disabled={busy || connection !== 'connected'}
            label={labels.returnToRoom}
            onClick={() => void send({ event: RoomEvents.RESUME, payload: { roomId: membership.id } })}
          />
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
        firstPlayerLabel={(mode) => firstPlayerOptions.find(({ value }) => value === (mode ?? defaultFirstPlayerMode))?.label ?? ''}
        maxScore={maxScoreOptions && { label: maxScoreOptions.label, defaultValue: maxScoreOptions.values[0] }}
        onCreate={() => openDialog({ kind: 'create' })}
        onJoin={(room) => !room.isPrivate
          ? void send({ event: RoomEvents.JOIN, payload: { roomId: room.id } })
          : openDialog({ kind: 'join', room })}
      />
      {dialog?.kind === 'create' && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? translations[language].cancel : labels[key]}
        minimumPlayersLabel={labels.minimumRoomPlayers}
        defaultFirstPlayerMode={defaultFirstPlayerMode}
        firstPlayerOptions={firstPlayerOptions}
        playerCounts={playerCounts}
        playerCountDropdown={playerCountDropdown}
        wordList={wordList}
        maxScoreOptions={maxScoreOptions}
        defaultRoomName={labels.defaultRoomName(displayName)}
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
        labels={labels}
        language={language}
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

function JoinRoomDialog({ room, labels, language, busy, error, connected, onClose, onJoin }: {
  room: LobbyRoom
  labels: typeof roomLobbyText.en
  language: Language
  busy: boolean
  error: string
  connected: boolean
  onClose: () => void
  onJoin: (password: string) => void
}) {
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
