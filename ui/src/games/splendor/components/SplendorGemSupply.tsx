import { Check, Sparkles, Undo2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { SplendorGameState } from '../../../../../shared/splendor-game.mjs'
import type { SplendorGem } from '../../../../../shared/splendor-match'
import { SPLENDOR_GEMS } from '../../../../../shared/splendor-room.mjs'
import { ModalDialog } from '../../../components/ModalDialog'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { splendorLobbyText, splendorRoomText, splendorTakeGemsText, splendorText } from '../i18n'
import { AssetDetails } from './AssetDetails'
import { Gem } from './Gem'

export type GemSelection = Partial<Record<SplendorGem, number>>
const selectionToast = 'splendor-gem-selection'

export function SplendorGemSupply({ game, language, onTake }: {
  game: SplendorGameState | null
  language: Language
  onTake?: (tokens: GemSelection) => Promise<boolean>
}) {
  const labels = splendorTakeGemsText[language]
  const names = splendorText[language].gems
  const options = game?.you?.turnOptions
  const take = onTake && options?.type === 'action' ? options.take : null
  const [selection, setSelection] = useState<SplendorGem[]>([])
  const [confirming, setConfirming] = useState(false)
  const [quantity, setQuantity] = useState(2)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const titleId = useId()
  const hasQuantityChoice = take?.distinctCount === 1 && selection.length === 2
  const selectedForConfirmation = hasQuantityChoice ? selection.slice(0, quantity) : selection
  const confirmedSelection = selectedForConfirmation.toSorted((a, b) => SPLENDOR_GEMS.indexOf(a) - SPLENDOR_GEMS.indexOf(b))

  function selectionError(message: string) {
    toast.error(message, { id: selectionToast, position: 'bottom-right' })
  }

  function selectGem(gem: SplendorGem) {
    if (!take?.colors.includes(gem) || confirming || submitting.current) return
    const repeated = selection.includes(gem)
    if (repeated && selection.length > 1) {
      selectionError(labels.useDifferentColor)
      return
    }
    if (repeated && !take.pairColors.includes(gem)) {
      selectionError(labels.pairUnavailable)
      return
    }
    const next = [...selection, gem]
    const canChoosePair = take.distinctCount === 1 && take.pairColors.includes(gem)
    toast.dismiss(selectionToast)
    setError('')
    setSelection(next)
    setConfirming(repeated || (next.length === take.distinctCount && !canChoosePair))
  }

  function unselectGem(gem: SplendorGem) {
    if (confirming || submitting.current) return
    toast.dismiss(selectionToast)
    setSelection((current) => current.filter((color) => color !== gem))
  }

  function cancel() {
    if (submitting.current) return
    setSelection([])
    setConfirming(false)
    setQuantity(2)
    setError('')
  }

  async function confirm() {
    if (!onTake || !confirming || submitting.current) return
    const tokens: GemSelection = {}
    for (const gem of confirmedSelection) tokens[gem] = (tokens[gem] ?? 0) + 1
    submitting.current = true
    setPending(true)
    setError('')
    try {
      if (await onTake(tokens)) return
      setError(labels.takeRejected)
    } catch {
      setError(labels.takeTimeout)
    }
    submitting.current = false
    setPending(false)
  }

  return (
    <>
      <ul className="splendor-gem-supply" aria-label={splendorRoomText[language].supply}>
        {SPLENDOR_GEMS.map((gem) => {
          const available = game?.supply[gem]
          if (gem === 'gold') {
            return (
              <li key={gem} className="splendor-gold-stack">
                <AssetDetails
                  language={language}
                  label={available === undefined ? names.gold : labels.available(names.gold, available)}
                  details={<p className="mt-2 mb-0 text-sm text-muted">{labels.goldHelp}</p>}
                  wrapperClassName="relative"
                >
                  <Gem gem={gem} alt="" motionKey={`supply:${gem}`} />
                  {available !== undefined && <span className="splendor-token-count" aria-hidden="true">{available}</span>}
                  <span aria-hidden="true" className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full border border-warning-line bg-paper text-warning shadow-sm">
                    <Sparkles size={12} />
                  </span>
                </AssetDetails>
              </li>
            )
          }
          const selected = selection.filter((color) => color === gem).length
          const selectable = take?.colors.includes(gem) && available !== undefined
          const unselectLabel = labels.unselect(names[gem])
          return (
            <li key={gem}>
              <div className="relative">
                {selectable ? (
                  <button
                    type="button"
                    className="relative block w-full cursor-pointer rounded-full border-0 bg-transparent p-0 outline-offset-4 hover:outline-2 hover:outline-focus-blue focus-visible:outline-2 focus-visible:outline-focus-blue aria-pressed:ring-3 aria-pressed:ring-positive aria-pressed:ring-offset-2 aria-pressed:ring-offset-paper"
                    aria-label={labels.stack(names[gem], available, selected)}
                    aria-pressed={selected > 0}
                    onClick={() => selectGem(gem)}
                  >
                    <Gem gem={gem} alt="" motionKey={`supply:${gem}`} />
                    <span className="splendor-token-count" aria-hidden="true">{available}</span>
                    {selected > 0 && (
                      <span aria-hidden="true" className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full border-2 border-positive bg-paper text-positive shadow-sm">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                ) : (
                  <AssetDetails
                    language={language}
                    label={available === undefined ? names[gem] : labels.available(names[gem], available)}
                    wrapperClassName="w-full"
                  >
                    <Gem gem={gem} alt="" motionKey={`supply:${gem}`} />
                    {available !== undefined && <span className="splendor-token-count" aria-hidden="true">{available}</span>}
                  </AssetDetails>
                )}
              </div>
              <button
                type="button"
                aria-label={unselectLabel}
                title={selected > 0 ? unselectLabel : undefined}
                className="mx-auto mt-1.5 grid h-11 w-11 max-w-full sm:size-9 cursor-pointer place-items-center rounded-full border border-line bg-paper p-0 text-ink enabled:hover:border-positive enabled:hover:text-positive disabled:cursor-default disabled:opacity-30"
                disabled={!selectable || selected === 0}
                onClick={() => unselectGem(gem)}
              >
                <Undo2 size={17} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      {confirming && take && (
        <ModalDialog
          titleId={titleId}
          className="m-auto w-90 max-w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-black/50"
          onClose={cancel}
          dismissible={!pending}
          initialFocus="[data-confirm]"
        >
          <h2 id={titleId} className="m-0 text-center text-lg font-semibold">{labels.title}</h2>
          <ul className="my-4 flex list-none justify-center gap-3 p-0">
            {confirmedSelection.map((gem, index) => (
              <li key={index} className="flex flex-col items-center gap-1 text-sm">
                <Gem gem={gem} alt="" className="size-11 object-contain" />{names[gem]}
              </li>
            ))}
          </ul>
          {hasQuantityChoice && (
            <label className="mb-4 flex items-center justify-center gap-2 text-sm">
              {labels.quantity}
              <select
                className="rounded-md border border-line bg-paper px-2 py-1 text-ink"
                disabled={pending}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.currentTarget.value))}
              >
                <option value={1}>{labels.gemCount(1)}</option>
                <option value={2}>{labels.gemCount(2)}</option>
              </select>
            </label>
          )}
          {error && <p role="alert" className="mb-3 text-sm font-semibold">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="primary-button" data-confirm disabled={pending} onClick={() => void confirm()}>
              {splendorLobbyText[language].confirm}
            </button>
            <button type="button" className="secondary-button" disabled={pending} onClick={cancel}>{translateRoom(language, 'cancel')}</button>
          </div>
        </ModalDialog>
      )}
    </>
  )
}
