import { Flag, Settings2, Shuffle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { desktopRoomActionClass, type RoomActions } from './RoomActionsMenu'
import { translateRoom } from '../i18n/roomText'
import type { Language } from '../i18n/translations'
import { RoomEvents } from '../realtime/roomEvents'
import { roomToast } from '../realtime/roomToast'
import { GameTimer, type GameTimerSound, type GameTimerTiming } from './GameTimer'

export type RoomSeatShuffle = { socket: Socket; roomId: string }

export function GameRoomHeader({ identity, spectators, resources, actions, progress, seatShuffle, timer }: {
  identity: ReactNode
  spectators?: ReactNode
  resources: (actions: RoomActions) => ReactNode
  actions: RoomActions
  progress: ReactNode
  timer?: GameTimerTiming & { language: Language; sound?: GameTimerSound }
  seatShuffle?: RoomSeatShuffle & { language: Language; playerCount: number }
}) {
  const [shuffling, setShuffling] = useState(false)
  const shuffleSeatsDisabled = !seatShuffle?.socket.connected || seatShuffle.playerCount < 2 || shuffling

  async function shuffleSeats() {
    if (!seatShuffle || actions.disabled || shuffleSeatsDisabled) return
    const { socket, roomId, language } = seatShuffle
    setShuffling(true)
    try {
      const result: { ok: boolean } = await socket.timeout(5_000).emitWithAck(RoomEvents.SHUFFLE_SEATS, { roomId })
      if (!result.ok) roomToast(translateRoom(language, 'shuffleSeatsFailed'), 'error')
    } catch {
      roomToast(translateRoom(language, 'shuffleSeatsFailed'), 'error')
    } finally {
      setShuffling(false)
    }
  }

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
          {seatShuffle && (
            <button type="button" className={desktopRoomActionClass} disabled={actions.disabled || shuffleSeatsDisabled}
              onClick={() => void shuffleSeats()}>
              <Shuffle size={16} aria-hidden="true" />{actions.t('shuffleSeats')}
            </button>
          )}
          {spectators}
        </div>
        {resources(seatShuffle ? { ...actions, onShuffleSeats: () => void shuffleSeats(), shuffleSeatsDisabled } : actions)}
      </header>
      <div className={`room-ui relative z-20 flex min-h-12 items-center border-b border-line/50 bg-paper/90 px-4 py-2 text-ink ${
        actions.onEndEarly ? 'sm:grid sm:grid-cols-[1fr_minmax(0,5fr)_1fr] sm:gap-x-3' : ''
      }`}>
        <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:col-start-2">
          {progress}
          {timer && (
            <div className="flex basis-full justify-center">
              <div className="w-full max-w-md"><GameTimer language={timer.language} timing={timer} sound={timer.sound} /></div>
            </div>
          )}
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
