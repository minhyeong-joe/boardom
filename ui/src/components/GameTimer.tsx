import { Hourglass } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { GAME_TIMER_EXPIRED } from '../../../shared/game-timer.mjs'
import clockTicking from '../assets/audio/clock-ticking.mp3'
import timeOut from '../assets/audio/time-out.wav'
import { roomPaceText } from '../i18n/roomPaceText'
import type { Language } from '../i18n/translations'

export type GameTimerTiming = {
  /** Timer deadline as a Unix timestamp in milliseconds. */
  endsAt: number
  durationMs: number
}

export type GameTimerSound = { socket: Socket; roomId: string }

const WARNING_FRACTION = 0.25
const TICKING_WINDOW_MS = 8_000

function useTimerSound(shouldTick: boolean, sound?: GameTimerSound) {
  const ticking = useRef<HTMLAudioElement>(null)
  const enabled = sound !== undefined
  const socket = sound?.socket
  const roomId = sound?.roomId

  useEffect(() => {
    if (!enabled || !shouldTick) return
    const clip = new Audio(clockTicking)
    ticking.current = clip
    const play = () => {
      if (ticking.current === clip && clip.paused && !clip.ended) void clip.play().catch(() => {})
    }
    play()
    // Browsers may require a user gesture before the first sound can play.
    window.addEventListener('click', play)
    window.addEventListener('keydown', play)
    return () => {
      ticking.current = null
      clip.pause()
      window.removeEventListener('click', play)
      window.removeEventListener('keydown', play)
    }
  }, [enabled, shouldTick])

  useEffect(() => {
    if (!socket) return
    const clip = new Audio(timeOut)
    clip.preload = 'auto'
    const handleTimeout = (event: { roomId: string }) => {
      if (event.roomId !== roomId) return
      ticking.current?.pause()
      ticking.current = null
      clip.currentTime = 0
      void clip.play().catch(() => {})
    }
    socket.on(GAME_TIMER_EXPIRED, handleTimeout)
    return () => { socket.off(GAME_TIMER_EXPIRED, handleTimeout) }
  }, [socket, roomId])
}

export function GameTimer({ language, timing: { endsAt, durationMs }, sound }: {
  language: Language
  timing: GameTimerTiming
  /** Supply sound only for the player whose clock is running. */
  sound?: GameTimerSound
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let timeout: number
    function tick() {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime < endsAt) timeout = window.setTimeout(tick, Math.min(100, endsAt - currentTime))
    }
    tick()
    return () => window.clearTimeout(timeout)
  }, [endsAt])

  const remainingMs = Math.max(0, Math.min(durationMs, endsAt - now))
  const fraction = remainingMs / durationMs
  useTimerSound(remainingMs > 0 && remainingMs <= TICKING_WINDOW_MS && fraction <= WARNING_FRACTION, sound)
  const seconds = Math.ceil(remainingMs / 1000)
  const time = seconds < 60 ? String(seconds).padStart(2, '0')
    : `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const color = fraction <= 0.1 ? 'bg-danger-fill' : fraction <= WARNING_FRACTION ? 'bg-warning' : 'bg-info'

  return (
    <div className="flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2 sm:px-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-warning-line/40 bg-warning-surface text-warning" aria-hidden="true">
        <Hourglass size={23} />
      </span>
      <div className="grid min-w-0 flex-1 gap-1" role="progressbar" aria-label={roomPaceText[language].remaining}
        aria-valuemin={0} aria-valuemax={Math.ceil(durationMs / 1000)} aria-valuenow={seconds}>
        <span className="text-lg leading-[22px] font-semibold text-ink tabular-nums">{time}</span>
        <span className="block h-2 w-full overflow-hidden rounded-full bg-line p-px">
          <span className={`block h-full rounded-full motion-safe:transition-[width,background-color] motion-safe:duration-100 motion-safe:ease-linear ${color}`}
            style={{ width: `${fraction * 100}%` }} />
        </span>
      </div>
    </div>
  )
}
