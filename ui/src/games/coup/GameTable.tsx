import type { ReactNode } from 'react'
import { GameTimer, type GameTimerSound, type GameTimerTiming } from '../../components/GameTimer'
import type { Language } from '../../i18n/translations'
import { CoupCourtDeck, CoupTreasury } from './GamePieces'
import { coupText } from './i18n'
import { CoupPlayerArea, type CoupPlayerView } from './PlayerArea'

export type CoupBoardTimer = { id?: number; timing: GameTimerTiming; sound?: GameTimerSound }

export function CoupPhasePanel({ title, description, children }: {
  title: string
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="grid gap-1.5 p-1 text-ink">
      <div className="grid gap-1.5" aria-live="polite" aria-atomic="true">
        <h2 className="m-0 text-lg font-semibold">{title}</h2>
        {description && <p className="m-0 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function CoupBoardArea({ language, courtCount, status, timer, exchangeEventId }: {
  language: Language
  courtCount: number
  status?: ReactNode
  timer?: CoupBoardTimer
  exchangeEventId?: number
}) {
  return (
    <div className="grid min-w-0 gap-3 rounded-xl border border-line bg-surface p-2.5">
      <div className="flex min-w-0 flex-wrap-reverse items-center gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-paper p-2.5">
          <div key={exchangeEventId} className={exchangeEventId ? 'coup-event' : undefined}>
            <CoupCourtDeck count={courtCount} language={language} />
          </div>
          <CoupTreasury language={language} />
        </div>
        {status != null && <div className="min-w-0 flex-[1_0_min(100%,14rem)]">{status}</div>}
      </div>
      {timer && <GameTimer key={timer.id ?? timer.timing.endsAt} language={language} timing={timer.timing} sound={timer.sound} />}
    </div>
  )
}

function CoupOpponents({ players, language, className }: {
  players: readonly CoupPlayerView[]
  language: Language
  className: string
}) {
  if (!players.length) return null
  return (
    <ul aria-label={coupText[language].otherPlayers} className={`m-0 grid list-none gap-2 p-0 ${className}`}>
      {players.map(player => <li key={player.id} className="min-w-0">
        <CoupPlayerArea player={player} language={language} />
      </li>)}
    </ul>
  )
}

export function CoupTable({ language, opponents, localPlayer, courtCount, status, timer, actions, exchangeEventId, isSpectator = false }: {
  language: Language
  opponents: readonly CoupPlayerView[]
  localPlayer?: CoupPlayerView
  courtCount: number
  status?: ReactNode
  timer?: CoupBoardTimer
  actions?: ReactNode
  exchangeEventId?: number
  isSpectator?: boolean
}) {
  const text = coupText[language]
  const spectatorRowClass = 'grid-cols-3'

  return (
    <section aria-label={text.table} className="@container min-w-0">
      <div className="grid min-w-0 gap-3 rounded-2xl border border-line bg-paper p-2.5 @md:p-3.5">
        {isSpectator && <CoupOpponents language={language} players={opponents.slice(0, 3)} className={spectatorRowClass} />}
        <div className={isSpectator ? undefined : '@3xl:order-2'}>
          <CoupBoardArea language={language} courtCount={courtCount} status={status} timer={timer} exchangeEventId={exchangeEventId} />
        </div>
        {isSpectator && <CoupOpponents language={language} players={opponents.slice(3)} className={spectatorRowClass} />}
        {!isSpectator && (localPlayer || actions != null) && (
          <div className="flex min-w-0 flex-col gap-3 @2xl:flex-row @3xl:order-3">
            {actions != null && <div className="min-w-0 flex-1 @2xl:order-2">{actions}</div>}
            {localPlayer && <div className="min-w-0 @2xl:w-64">
              <CoupPlayerArea player={localPlayer} language={language} local />
            </div>}
          </div>
        )}
        {!isSpectator && <CoupOpponents language={language} players={opponents}
          className="grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] @3xl:order-1" />}
      </div>
    </section>
  )
}
