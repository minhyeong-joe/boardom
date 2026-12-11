import { Minus, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { SplendorAction, SplendorGameState } from '../../../../../shared/splendor-game.mjs'
import type { SplendorGem } from '../../../../../shared/splendor-match'
import { SPLENDOR_GEMS, type SplendorTier } from '../../../../../shared/splendor-room.mjs'
import { ModalDialog } from '../../../components/ModalDialog'
import { translateRoom } from '../../../i18n/roomText'
import { translations, type Language } from '../../../i18n/translations'
import { splendorCardActionsText, splendorText } from '../i18n'
import type { RoomResult } from '../playContext'
import { Card } from './Card'
import { GemAmounts } from './GamePieces'
import { Gem } from './Gem'

const paymentGemClass = 'inline-flex min-h-9 max-w-full items-center gap-0.5 rounded-md px-0.5 text-sm font-semibold tabular-nums sm:min-h-10 sm:gap-1 sm:px-1'
const stepButtonClass = 'grid size-8 shrink-0 place-items-center rounded-md border border-line bg-surface p-0 text-ink enabled:cursor-pointer enabled:hover:bg-raised disabled:opacity-45'
const gemColors = SPLENDOR_GEMS.filter((gem) => gem !== 'gold')

export type CardActionTarget =
  | { source: 'deck'; tier: SplendorTier }
  | { source: 'market' | 'reserved'; cardId: string }

export function SplendorCardActions({ target, game, language, onSubmit, onClose }: {
  target: CardActionTarget
  game: SplendorGameState
  language: Language
  onSubmit: (action: SplendorAction) => Promise<RoomResult>
  onClose: () => void
}) {
  const titleId = useId()
  const paymentHintId = useId()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [choosingPayment, setChoosingPayment] = useState(false)
  const [goldSwaps, setGoldSwaps] = useState<Partial<Record<SplendorGem, number>>>({})
  const submitting = useRef(false)
  const paymentHeading = useRef<HTMLHeadingElement>(null)
  const buyButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (choosingPayment) paymentHeading.current?.focus()
  }, [choosingPayment])
  const labels = splendorCardActionsText[language]
  const text = splendorText[language]
  const options = game.you?.turnOptions
  const player = game.players.find(({ userId }) => userId === game.you?.userId)
  if (options?.type !== 'action' || !player) return null

  const cards = target.source === 'market' ? Object.values(game.market).flat() : game.you?.reservedCards
  const card = target.source !== 'deck' ? cards?.find((entry) => entry?.id === target.cardId) : undefined
  const tier = target.source === 'deck' ? target.tier : card?.tier
  if (tier === undefined) return null
  const availableGold = player.tokens.gold
  const quote = card && options.purchase.find((option) => option.source === target.source && option.cardId === card.id)
  const canReserve = target.source === 'deck'
    ? options.reserve.deckTiers.includes(target.tier)
    : target.source === 'market' && options.reserve.marketCardIds.includes(target.cardId)
  const requiredGold = quote?.payment.gold ?? 0
  const goldUsed = requiredGold + Object.values(goldSwaps).reduce((total, count) => total + count, 0)
  const payment = quote ? { ...quote.payment, gold: goldUsed } : null
  const editableGems = gemColors.filter((gem) => (quote?.payment[gem] ?? 0) > 0)
  if (payment) {
    for (const gem of editableGems) payment[gem] = (payment[gem] ?? 0) - (goldSwaps[gem] ?? 0)
  }
  const payableGems = SPLENDOR_GEMS.filter((gem) => (payment?.[gem] ?? 0) > 0)
  const showGoldControls = availableGold > requiredGold && editableGems.length > 0

  function adjustGold(gem: SplendorGem, change: 1 | -1) {
    if (submitting.current) return
    setError('')
    setGoldSwaps((current) => {
      const swaps = (current[gem] ?? 0) + change
      const totalGold = requiredGold + Object.values(current).reduce((total, count) => total + count, 0) + change
      if (swaps < 0 || swaps > (quote?.payment[gem] ?? 0) || totalGold > availableGold) return current
      return { ...current, [gem]: swaps }
    })
  }

  async function submit(action: SplendorAction) {
    if (submitting.current) return
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const result = await onSubmit(action)
      if (result.ok) {
        onClose()
        return
      }
      setError(
        result.code === 'INVALID_PAYMENT' ? labels.paymentRejected :
        result.code === 'RESERVATION_LIMIT' ? labels.reservationLimit :
        result.code === 'CARD_UNAVAILABLE' ? labels.cardUnavailable : labels.actionFailed,
      )
    } catch {
      setError(labels.actionTimeout)
    }
    submitting.current = false
    setPending(false)
  }

  function reserve() {
    if (!canReserve) return
    if (target.source === 'deck') void submit({ type: 'reserve-card', source: 'deck', tier: target.tier })
    if (target.source === 'market') void submit({ type: 'reserve-card', source: 'market', cardId: target.cardId })
  }

  function buy() {
    if (target.source === 'deck' || !payment) return
    void submit({ type: 'purchase-card', source: target.source, cardId: target.cardId, payment })
  }

  function startPurchase() {
    if (!quote || submitting.current) return
    setError('')
    setChoosingPayment(true)
  }

  function backToCard() {
    setError('')
    setGoldSwaps({})
    setChoosingPayment(false)
    requestAnimationFrame(() => buyButton.current?.focus())
  }

  const level = text.level(tier)
  const cancelButton = (
    <button type="button" className="secondary-button" disabled={pending} onClick={onClose} data-card-close>
      {translateRoom(language, 'cancel')}
    </button>
  )
  return (
    <ModalDialog
      titleId={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-md max-w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-4 text-ink shadow-xl backdrop:bg-black/50 sm:p-5"
      onClose={onClose}
      dismissible={!pending}
      initialFocus="[data-card-close]"
    >
      {choosingPayment && payment ? (
        <>
          <h2 ref={paymentHeading} tabIndex={-1} id={titleId} className="m-0 text-lg font-semibold">
            {labels.choosePayment}
          </h2>
          <div className="mt-3 rounded-lg border border-warning-line bg-warning-surface p-2" aria-live="polite">
            {payableGems.length ? (
              <ul className="m-0 flex list-none gap-1 p-0" aria-label={labels.tokensToPay}>
                {payableGems.map((gem) => (
                  <li key={gem} className="min-w-0">
                    <span className={paymentGemClass}>
                      <Gem gem={gem} alt={text.gems[gem]} className="size-6 min-w-0 object-contain sm:size-8" />
                      <span className="shrink-0">{payment[gem]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="m-0 px-1 text-sm text-muted">{labels.noPayment}</p>}
          </div>
          {showGoldControls && (
            <fieldset className="mt-3 min-w-0 rounded-lg border border-line bg-paper p-2" aria-describedby={paymentHintId}>
              <legend className="px-1.5 text-sm font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Gem gem="gold" alt="" className="size-5 shrink-0" />
                  <span role="status">{labels.goldUsed(goldUsed, availableGold)}</span>
                </span>
              </legend>
              <p id={paymentHintId} className="m-0 text-xs text-muted">{labels.paymentHint}</p>
              <ul className="mt-2 mb-0 grid list-none grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2 p-0">
                {editableGems.map((gem) => {
                  const swaps = goldSwaps[gem] ?? 0
                  return (
                    <li key={gem} className="flex items-center justify-between gap-0.5 rounded-md border border-line bg-surface p-0.5">
                      <Gem gem={gem} alt={text.gems[gem]} className="size-5 shrink-0 object-contain" />
                      <div className="flex items-center gap-0.5">
                        <button type="button" className={stepButtonClass} aria-label={labels.removeGoldReplacement(text.gems[gem])}
                          title={labels.removeGoldReplacement(text.gems[gem])}
                          disabled={pending || swaps === 0} onClick={() => adjustGold(gem, -1)}>
                          <Minus size={16} aria-hidden="true" />
                        </button>
                        <span className="min-w-3 text-center text-sm font-semibold tabular-nums">{swaps}</span>
                        <button type="button" className={stepButtonClass} aria-label={labels.addGoldReplacement(text.gems[gem])}
                          title={labels.addGoldReplacement(text.gems[gem])}
                          disabled={pending || !payment[gem] || goldUsed >= availableGold}
                          onClick={() => adjustGold(gem, 1)}>
                          <Plus size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </fieldset>
          )}
        </>
      ) : (
        <>
          <h2 id={titleId} className="m-0 text-lg font-semibold">
            {card ? `${level} · ${text.gems[card.bonus]}` : labels.reserveFromDeck(level)}
          </h2>
          <div className="mt-4 flex items-start gap-4">
            {card
              ? <Card {...card} alt="" className="w-26 shrink-0 shadow sm:w-36" />
              : <Card tier={tier} alt="" className="w-26 shrink-0 shadow sm:w-36" />}
            {card ? (
              <dl className="m-0 grid min-w-0 gap-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <dt className="text-muted">{text.prestige}</dt>
                  <dd className="m-0 font-semibold">{card.prestigePoints}</dd>
                </div>
                <div className="flex items-center gap-2">
                  <dt className="text-muted">{labels.bonus}</dt>
                  <dd className="m-0"><Gem gem={card.bonus} alt={text.gems[card.bonus]} className="size-6" /></dd>
                </div>
                <div className="grid gap-1.5">
                  <dt className="text-muted">{text.cost}</dt>
                  <dd className="m-0">
                    <GemAmounts amounts={card.cost} language={language} compact />
                  </dd>
                </div>
              </dl>
            ) : <p className="m-0 text-sm text-muted">{labels.blindCard}</p>}
          </div>
          {target.source !== 'reserved' && (
            <p className="mt-3 mb-0 text-sm text-muted">
              {canReserve ? (game.supply.gold > 0 ? labels.goldAvailable : labels.noGold) : labels.reservationLimit}
            </p>
          )}
        </>
      )}
      {error && <p role="alert" className="mt-3 mb-0 text-sm font-semibold text-danger-red">{error}</p>}
      {choosingPayment ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="primary-button disabled:opacity-50" disabled={pending} onClick={buy}>
            {labels.confirmPayment}
          </button>
          <button type="button" className="secondary-button" disabled={pending} onClick={backToCard}>
            {translations[language].back}
          </button>
        </div>
      ) : (
        <div className={`mt-4 grid gap-2 ${target.source === 'market' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {card && (
            <button
              ref={buyButton}
              type="button"
              className="primary-button disabled:opacity-50"
              disabled={pending || !quote}
              title={quote ? undefined : labels.cannotAfford}
              onClick={startPurchase}
            >{labels.buy}</button>
          )}
          {target.source !== 'reserved' && (
            <button
              type="button"
              className={`${target.source === 'deck' ? 'primary-button' : 'secondary-button'} disabled:opacity-50`}
              disabled={pending || !canReserve}
              onClick={reserve}
            >{labels.reserve}</button>
          )}
          {cancelButton}
        </div>
      )}
    </ModalDialog>
  )
}
