import { Minimize2, Minus, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { SplendorAction, SplendorGameState } from '../../../../../shared/splendor-game.mjs'
import { SPLENDOR_GEMS, SPLENDOR_TOKEN_LIMIT, type SplendorNobleId, type SplendorToken } from '../../../../../shared/splendor-room.mjs'
import { ModalDialog } from '../../../components/ModalDialog'
import { GameTimer, type GameTimerSound } from '../../../components/GameTimer'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { splendorText, splendorTurnResolutionText } from '../i18n'
import type { RoomResult } from '../playContext'
import { Gem } from './Gem'
import { GemAmounts } from './GamePieces'
import { Noble } from './Noble'

type FollowUp = Exclude<NonNullable<NonNullable<SplendorGameState['you']>['turnOptions']>, { type: 'action' }>

export function SplendorTurnResolution({ game, choice, language, suspended, timerSound, onSubmit }: {
  game: SplendorGameState
  choice: FollowUp | { type: 'pass' }
  language: Language
  suspended: boolean
  timerSound?: GameTimerSound
  onSubmit: (action: SplendorAction) => Promise<RoomResult>
}) {
  const titleId = useId()
  const [tokens, setTokens] = useState<Partial<Record<SplendorToken, number>>>({})
  const [nobleId, setNobleId] = useState<SplendorNobleId>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [minimized, setMinimized] = useState(false)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const submitting = useRef(false)
  useEffect(() => {
    if (minimized) resumeButton.current?.focus({ preventScroll: true })
  }, [minimized])
  const labels = splendorTurnResolutionText[language]
  const text = splendorText[language]
  const player = game.players.find(({ userId }) => userId === game.you?.userId)
  if (!player || suspended) return null

  const returning = choice.type === 'return-tokens'
  const selectingNoble = choice.type === 'choose-noble'
  const selectedCount = Object.values(tokens).reduce((sum, count) => sum + count, 0)
  const remaining = returning ? choice.count - selectedCount : 0
  const eligibleNobles = selectingNoble ? game.nobles.filter(({ id }) => choice.nobleIds.includes(id)) : []
  const action: SplendorAction | undefined = returning
    ? (remaining === 0 ? { type: 'return-tokens', tokens } : undefined)
    : selectingNoble
      ? (nobleId ? { type: 'choose-noble', nobleId } : undefined)
      : { type: 'pass' }

  function adjustReturn(gem: SplendorToken, change: number) {
    setError('')
    setTokens((current) => {
      const count = (current[gem] ?? 0) + change
      const updated = { ...current }
      if (count === 0) delete updated[gem]
      else updated[gem] = count
      return updated
    })
  }

  async function submit(nextAction: SplendorAction | undefined) {
    if (!nextAction || submitting.current) return
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const result = await onSubmit(nextAction)
      if (result.ok) return
      setError(labels.actionFailed)
    } catch {
      setError(labels.actionTimeout)
    }
    submitting.current = false
    setPending(false)
  }

  if (returning && minimized) {
    return (
      <div className="sticky top-2 z-20 mx-auto mb-3 flex max-w-[94rem] flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-line bg-paper px-3 py-2 shadow-sm">
        <p className="m-0 text-sm font-medium">{labels.returnProgress(selectedCount, choice.count)}</p>
        <button ref={resumeButton} type="button" className="primary-button" aria-haspopup="dialog" onClick={() => setMinimized(false)}>
          {labels.resumeReturn}
        </button>
      </div>
    )
  }

  return (
    <ModalDialog
      preserveChatFocus
      titleId={titleId}
      className={`m-auto box-border w-[calc(100dvw-1.5rem)] max-w-md overflow-y-auto rounded-xl border border-line bg-surface p-3 text-ink shadow-xl backdrop:bg-black/50 sm:p-5 ${returning ? 'sm:max-w-xl' : ''}`}
      dismissible={false}
      onClose={() => {}}
      initialFocus="[data-turn-heading]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id={titleId} data-turn-heading tabIndex={-1} className="m-0 text-lg font-semibold">
          {returning ? labels.returnTitle : selectingNoble ? labels.nobleTitle : labels.passTitle}
        </h2>
        {returning && (
          <button type="button" className="secondary-button inline-flex items-center gap-1.5 disabled:opacity-50" disabled={pending} onClick={() => setMinimized(true)}>
            <Minimize2 size={14} aria-hidden="true" />{labels.viewMarket}
          </button>
        )}
      </div>
      <p className="mt-1 mb-0 text-sm text-muted">
        {returning ? labels.returnHint(SPLENDOR_TOKEN_LIMIT) : selectingNoble ? labels.nobleHint : labels.passHint}
      </p>
      {selectingNoble && game.timer?.kind === 'noble' && (
        <div className="mt-3"><GameTimer language={language} timing={game.timer} sound={timerSound} /></div>
      )}
      <form className="mt-3" onSubmit={(event) => { event.preventDefault(); void submit(action) }}>
        {returning && (
          <>
            <ul className="m-0 grid list-none gap-1.5 p-0 text-sm sm:grid-cols-2">
              {SPLENDOR_GEMS.filter((gem) => player.tokens[gem] > 0).map((gem) => {
                const name = text.gems[gem]
                const count = tokens[gem] ?? 0
                const stepClass = 'grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface p-0 text-ink enabled:cursor-pointer enabled:hover:bg-raised disabled:opacity-45'
                return (
                  <li key={gem} className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-line bg-paper px-2 py-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <Gem gem={gem} alt="" className="size-7 shrink-0" />
                      <span className="wrap-anywhere font-semibold">{name}<small className="block font-normal text-muted">{labels.held(player.tokens[gem])}</small></span>
                    </span>
                    <div className="ml-auto flex items-center gap-2">
                      <button type="button" className={stepClass} aria-label={labels.undoReturn(name)} disabled={pending || count === 0} onClick={() => adjustReturn(gem, -1)}>
                        <Minus size={16} aria-hidden="true" />
                      </button>
                      <span className="min-w-3 text-center font-semibold tabular-nums">{count}</span>
                      <button type="button" className={stepClass} aria-label={labels.returnOne(name)} disabled={pending || remaining === 0 || count >= player.tokens[gem]} onClick={() => adjustReturn(gem, 1)}>
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p role="status" className="mt-2 mb-0 text-right text-sm font-semibold tabular-nums">{labels.remaining(remaining)}</p>
          </>
        )}
        {selectingNoble && (
          <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0" aria-labelledby={titleId}>
            {eligibleNobles.map((noble) => (
              <label key={noble.id} className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-paper p-2 has-checked:border-focus-blue has-checked:bg-raised">
                <input type="radio" name="noble" checked={nobleId === noble.id} disabled={pending} onChange={() => { setError(''); setNobleId(noble.id) }} />
                <Noble noble={noble.id} className="w-12 shrink-0 rounded-md" label="" />
                <span className="grid min-w-0 gap-0.5 text-sm">
                  <strong>{text.nobleNames[noble.id]}</strong>
                  <span className="text-muted">{text.prestige} {noble.prestigePoints}</span>
                  <GemAmounts amounts={noble.requirements} language={language} compact />
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {error && <p role="alert" className="mt-3 mb-0 text-sm font-semibold text-danger-red">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-x-2">
          <button type="submit" className="primary-button min-w-0 flex-auto wrap-anywhere disabled:opacity-50" disabled={pending || !action}>
            {returning ? labels.confirmReturn : selectingNoble ? labels.confirmNoble : labels.confirmPass}
          </button>
          {returning && choice.canCancel && (
            <button type="button" className="secondary-button mt-2 min-w-0 flex-auto wrap-anywhere disabled:opacity-50" disabled={pending}
              onClick={() => void submit({ type: 'cancel-overflow' })}>
              {translateRoom(language, 'cancel')}
            </button>
          )}
        </div>
      </form>
    </ModalDialog>
  )
}
