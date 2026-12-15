import { Hourglass } from 'lucide-react'
import { useEffect, useState } from 'react'
import { roomPaceText } from '../i18n/roomPaceText'
import type { Language } from '../i18n/translations'

export type GameTimerTiming = {
  /** Timer deadline as a Unix timestamp in milliseconds. */
  endsAt: number
  durationMs: number
}

function Countdown({ endsAt, durationMs, language }: GameTimerTiming & { language: Language }) {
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
  const seconds = Math.ceil(remainingMs / 1000)
  const time = seconds < 60 ? String(seconds).padStart(2, '0')
    : `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const color = fraction <= 0.1 ? 'bg-danger-fill' : fraction <= 0.25 ? 'bg-warning' : 'bg-info'

  return (
    <div className="grid min-w-0 flex-1 gap-1" role="progressbar" aria-label={roomPaceText[language].remaining}
      aria-valuemin={0} aria-valuemax={Math.ceil(durationMs / 1000)} aria-valuenow={seconds}>
      <span className="text-lg leading-[22px] font-semibold text-ink tabular-nums">{time}</span>
      <span className="block h-2 w-full overflow-hidden rounded-full bg-line p-px">
        <span className={`block h-full rounded-full motion-safe:transition-[width,background-color] motion-safe:duration-100 motion-safe:ease-linear ${color}`}
          style={{ width: `${fraction * 100}%` }} />
      </span>
    </div>
  )
}

export function GameTimer({ language, timing }: {
  language: Language
  timing: GameTimerTiming
}) {
  return (
    <div className="flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2 sm:px-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-warning-line/40 bg-warning-surface text-warning" aria-hidden="true">
        <Hourglass size={23} />
      </span>
      <Countdown key={timing.endsAt} {...timing} language={language} />
    </div>
  )
}
