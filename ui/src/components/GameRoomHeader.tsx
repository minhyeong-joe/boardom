import { Flag, Settings2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { desktopRoomActionClass, type RoomActions } from './RoomActionsMenu'

export function GameRoomHeader({ identity, spectators, resources, actions, progress }: {
  identity: ReactNode
  spectators?: ReactNode
  resources: (actions: RoomActions) => ReactNode
  actions: RoomActions
  progress: ReactNode
}) {
  return (
    <>
      <header className="room-ui relative z-30 flex items-center justify-between gap-2 border-b border-line/50 bg-paper/90 px-3 py-2 text-ink backdrop-blur-sm sm:gap-4 sm:px-4">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          {identity}
          {actions.onSettings && (
            <button type="button" aria-haspopup="dialog" className={desktopRoomActionClass}
              disabled={actions.disabled} onClick={actions.onSettings}>
              <Settings2 size={16} aria-hidden="true" />{actions.t('settings')}
            </button>
          )}
          {spectators}
        </div>
        {resources(actions)}
      </header>
      <div className={`room-ui relative z-20 flex min-h-12 items-center border-b border-line/50 bg-paper/90 px-4 py-2 text-ink ${
        actions.onEndEarly ? 'sm:grid sm:grid-cols-[1fr_minmax(0,5fr)_1fr] sm:gap-x-3' : ''
      }`}>
        <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:col-start-2">
          {progress}
        </div>
        {actions.onEndEarly && (
          <button type="button" aria-haspopup="dialog" className={`${desktopRoomActionClass} justify-self-end`}
            disabled={actions.disabled || actions.endEarlyDisabled} onClick={actions.onEndEarly}>
            <Flag size={16} aria-hidden="true" />{actions.t('endEarly')}
          </button>
        )}
      </div>
    </>
  )
}
