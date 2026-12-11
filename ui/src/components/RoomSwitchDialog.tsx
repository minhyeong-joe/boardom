import { useId } from 'react'
import { games } from '../data/games'
import { translations, type Language } from '../i18n/translations'
import type { useLobbyRoomCommand } from '../realtime/useLobbyRoomCommand'
import { ModalDialog } from './ModalDialog'
import { ReturnToRoomButton } from './ReturnToRoomButton'

export function RoomSwitchDialog({ command, language, connected }: {
  command: ReturnType<typeof useLobbyRoomCommand>
  language: Language
  connected: boolean
}) {
  const titleId = useId()
  const { roomSwitch, busy, cancelSwitch, returnToRoom, confirmSwitch } = command
  if (!roomSwitch) return null

  const { room } = roomSwitch
  const messages = translations[language]
  const labels = messages.currentRoom
  const gameTitle = games.find(({ id }) => id === room.gameId)?.title[language]
  const playerCount = labels.players.replace('{current}', String(room.currentPlayers)).replace('{max}', String(room.maxPlayers))
  const buttonClassName = 'min-h-11 rounded-lg px-2 py-2 text-center text-xs font-semibold leading-tight disabled:opacity-50 sm:px-3 sm:text-sm'

  return (
    <ModalDialog titleId={titleId} onClose={cancelSwitch} dismissible={!busy}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-paper p-5 text-ink shadow-xl backdrop:bg-black/60 sm:p-6">
      <h2 id={titleId} className="m-0 text-xl font-bold">{labels.alreadyInRoom}</h2>
      <div className="my-4 rounded-lg border border-positive-line bg-positive-surface p-4">
        <p className="m-0 wrap-anywhere font-semibold">{room.name}</p>
        <p className="mt-1 mb-0 text-sm text-muted">{gameTitle}</p>
        <p className="mt-2 mb-0 flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-semibold text-positive">{labels.status[room.status]}</span>
          <span aria-hidden="true">·</span>
          <span>{playerCount}</span>
        </p>
      </div>
      <div className="flex flex-nowrap justify-end gap-1.5 sm:gap-2" aria-busy={busy}>
        <ReturnToRoomButton
          className={`${buttonClassName} inline-flex items-center justify-center gap-2 border-0 bg-action-green text-white hover:enabled:bg-action-green-hover`}
          iconClassName="hidden sm:block" onClick={returnToRoom} disabled={busy || !connected} label={labels.returnToRoom} />
        {confirmSwitch && (
          <button type="button" onClick={confirmSwitch} disabled={busy || !connected}
            className={`${buttonClassName} border-0 bg-danger-fill text-white hover:enabled:bg-danger-fill-hover`}>
            {labels.exitRoom}
          </button>
        )}
        <button type="button" onClick={cancelSwitch} disabled={busy} autoFocus
          className={`${buttonClassName} border border-field-line bg-paper text-ink hover:enabled:bg-surface`}>
          {messages.cancel}
        </button>
      </div>
    </ModalDialog>
  )
}
