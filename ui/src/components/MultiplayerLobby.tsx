import { useId, useState } from 'react'
import { DEFAULT_ROOM_SEAT_ORDER } from '../../../shared/room-seats.mjs'
import { RoomLobbyList } from './RoomLobbyList'
import { ModalDialog } from './ModalDialog'
import { RoomSettingsDialog, type RoomSettingsDialogProps } from './RoomSettingsDialog'
import { RoomSwitchDialog } from './RoomSwitchDialog'
import { ReturnToRoomButton } from './ReturnToRoomButton'
import type { ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import type { GameConnection } from '../realtime/useGameConnection'
import { roomSeatText, type roomLobbyText } from '../i18n/roomLobbyText'
import { translations, type Language } from '../i18n/translations'
import { RoomEvents } from '../realtime/roomEvents'
import { useLobbyRoomCommand } from '../realtime/useLobbyRoomCommand'
import { useRoomLobby, type LobbyRoom } from '../realtime/useRoomLobby'

type RoomDialog<Room> = { kind: 'create' } | { kind: 'join'; room: Room }

export function MultiplayerLobby<Mode extends string>({
  socket, language, connection, displayName, roomPath, labels, roomError,
  defaultFirstPlayerMode, firstPlayerOptions, playerCounts, playerCountDropdown, wordList, maxScoreOptions, resources, showReturnToRoom,
  supportsSeatOrder, spectatorRolesLabel, paceOptions, paceHelp,
}: {
  socket: Socket
  language: Language
  connection: GameConnection
  displayName: string
  roomPath: string
  labels: typeof roomLobbyText.en & { firstPlayerMode?: string; firstPlayerModeHelp?: string }
  roomError: (code: string) => string
  defaultFirstPlayerMode: Mode
  firstPlayerOptions: RoomSettingsDialogProps<Mode>['firstPlayerOptions']
  playerCounts?: readonly number[]
  playerCountDropdown?: boolean
  wordList?: RoomSettingsDialogProps<Mode>['wordList']
  maxScoreOptions?: RoomSettingsDialogProps<Mode>['maxScoreOptions']
  paceOptions?: NonNullable<RoomSettingsDialogProps<Mode>['paceSettings']>['options']
  paceHelp?: NonNullable<RoomSettingsDialogProps<Mode>['paceSettings']>['help']
  resources: ReactNode
  showReturnToRoom?: boolean
  supportsSeatOrder?: boolean
  spectatorRolesLabel?: string
}) {
  type Room = LobbyRoom<Mode>
  const { rooms, membership } = useRoomLobby<Room>(socket)
  const [dialog, setDialog] = useState<RoomDialog<Room> | null>(null)
  const [error, setError] = useState('')
  const connected = connection === 'connected'
  const command = useLobbyRoomCommand({
    socket, connected, roomPath, membershipId: membership?.id, timeoutMessage: labels.roomRequestTimeout, roomError, language,
  })
  const { busy, send } = command

  function openDialog(next: RoomDialog<Room>) {
    setError('')
    setDialog(next)
  }

  return (
    <>
      {resources}
      {showReturnToRoom && membership && <ReturnToRoomButton label={labels.returnToRoom}
        className="secondary-button mt-3 inline-flex items-center gap-2" disabled={!connected || busy}
        onClick={() => void send(RoomEvents.RESUME, { roomId: membership.id })} />}
      <RoomLobbyList
        className="mt-3"
        rooms={rooms}
        language={language}
        connection={connection}
        busy={busy}
        t={(key) => labels[key] ?? ''}
        roomsAvailable={labels.roomsAvailable}
        showPace={!!paceOptions}
        settingsForRoom={(room) => {
          const firstPlayer = firstPlayerOptions.find(({ value }) => value === (room.firstPlayerMode ?? defaultFirstPlayerMode))
          const wordLanguage = wordList?.options.find(({ value }) => value === room.wordLanguage) ?? wordList?.options[0]
          return {
            firstPlayerLabel: firstPlayerOptions.length > 1 ? firstPlayer?.label : undefined,
            seatOrder: supportsSeatOrder ? room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER : undefined,
            maxScore: maxScoreOptions && { label: maxScoreOptions.label, value: room.maxScore ?? maxScoreOptions.values[0] },
            language: wordLanguage && {
              label: translations[language].language, code: wordLanguage.value, name: wordLanguage.label,
            },
          }
        }}
        onCreate={() => openDialog({ kind: 'create' })}
        onJoin={(room) => !room.isPrivate
          ? void send(RoomEvents.JOIN, { roomId: room.id })
          : openDialog({ kind: 'join', room })}
      />
      {dialog?.kind === 'create' && <RoomSettingsDialog
        t={(key) => key === 'cancel' ? translations[language].cancel : labels[key] ?? ''}
        minimumPlayersLabel={labels.minimumRoomPlayers}
        defaultFirstPlayerMode={defaultFirstPlayerMode}
        firstPlayerOptions={firstPlayerOptions}
        seatOrderText={supportsSeatOrder ? roomSeatText[language] : undefined}
        playerCounts={playerCounts}
        playerCountDropdown={playerCountDropdown}
        spectatorRolesLabel={spectatorRolesLabel}
        wordList={wordList}
        maxScoreOptions={maxScoreOptions}
        paceSettings={paceOptions && { language, options: paceOptions, help: paceHelp }}
        defaultRoomName={labels.defaultRoomName(displayName)}
        pending={busy}
        disableSubmit={connection !== 'connected'}
        error={error}
        onClose={() => setDialog(null)}
        onSave={({ password, ...settings }) => {
          const privatePassword = password?.trim() ? password : undefined
          setError('')
          void send(RoomEvents.CREATE, { ...settings, isPublic: privatePassword === undefined, password: privatePassword }, { onError: setError })
        }}
      />}
      {dialog?.kind === 'join' && <JoinRoomDialog
        room={dialog.room}
        labels={labels}
        language={language}
        busy={busy}
        error={error}
        connected={connected}
        onClose={() => setDialog(null)}
        onJoin={(password) => {
          setError('')
          void send(RoomEvents.JOIN, { roomId: dialog.room.id, password }, { onError: setError })
        }}
      />}
      <RoomSwitchDialog command={command} language={language} connected={connected} />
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
