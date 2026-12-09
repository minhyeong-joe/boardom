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
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [choosingPayment, setChoosingPayment] = useState(false)
  const [coloredPayment, setColoredPayment] = useState<Partial<Record<SplendorGem, number>>>({})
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
  const goldUsed = gemColors.reduce((total, gem) => {
    const original = quote?.payment[gem] ?? 0
    return total + original - (coloredPayment[gem] ?? original)
  }, quote?.payment.gold ?? 0)
  const payment = quote ? { ...quote.payment, ...coloredPayment, gold: goldUsed } : null
  const editableColors = gemColors.filter((gem) => (quote?.payment[gem] ?? 0) > 0)
  const canSubstitute = editableColors.length > 0 && availableGold > (quote?.payment.gold ?? 0)

  function adjustPayment(gem: SplendorGem, change: number) {
    if (!payment || !quote || submitting.current) return
    const count = (payment[gem] ?? 0) + change
    if (count < 0 || count > (quote.payment[gem] ?? 0) || goldUsed - change > availableGold) return
    setError('')
    setColoredPayment({ ...coloredPayment, [gem]: count })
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
    if (availableGold > 0 && Object.values(quote.payment).some(Boolean)) {
      setError('')
      setChoosingPayment(true)
    } else {
      buy()
    }
  }

  function backToCard() {
    setError('')
    setColoredPayment({})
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
      {choosingPayment && payment && quote ? (
        <>
          <h2 ref={paymentHeading} tabIndex={-1} id={titleId} className="m-0 text-lg font-semibold">
            {labels.choosePayment}
          </h2>
          {canSubstitute && <p className="mt-2 mb-0 text-sm text-muted">{labels.paymentHint}</p>}
          <ul className="mt-3 mb-0 grid list-none gap-2 p-0 text-sm">
            {editableColors.map((gem) => {
              const count = payment[gem] ?? 0
              return (
                <li key={gem} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-1.5">
                  <span className="inline-flex items-center gap-2"><Gem gem={gem} alt="" className="size-6" />{text.gems[gem]}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="grid size-9 place-items-center rounded-md border border-line bg-surface p-0 text-ink disabled:opacity-50"
                      aria-label={labels.useLess(text.gems[gem])}
                      disabled={pending || count === 0 || goldUsed >= availableGold}
                      onClick={() => adjustPayment(gem, -1)}
                    ><Minus size={16} aria-hidden="true" /></button>
                    <span className="min-w-3 text-center font-semibold tabular-nums">{count}</span>
                    <button
                      type="button"
                      className="grid size-9 place-items-center rounded-md border border-line bg-surface p-0 text-ink disabled:opacity-50"
                      aria-label={labels.useMore(text.gems[gem])}
                      disabled={pending || count >= (quote.payment[gem] ?? 0)}
                      onClick={() => adjustPayment(gem, 1)}
                    ><Plus size={16} aria-hidden="true" /></button>
                  </div>
                </li>
              )
            })}
            <li className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-warning-line bg-warning-surface px-3 py-1.5">
              <span className="inline-flex items-center gap-2"><Gem gem="gold" alt="" className="size-6" />{text.gems.gold}</span>
              <span className="text-right font-semibold tabular-nums" aria-live="polite">{goldUsed}</span>
            </li>
          </ul>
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
          {target.source === 'market' && cancelButton}
          {target.source !== 'reserved' && (
            <button
              type="button"
              className={`${target.source === 'deck' ? 'primary-button' : 'secondary-button'} disabled:opacity-50`}
              disabled={pending || !canReserve}
              onClick={reserve}
            >{labels.reserve}</button>
          )}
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
          {target.source !== 'market' && cancelButton}
        </div>
      )}
    </ModalDialog>
  )
}
