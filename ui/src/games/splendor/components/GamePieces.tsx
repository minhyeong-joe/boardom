import { Check, EyeOff } from 'lucide-react'
import type { SplendorCard, SplendorNobleTile } from '../../../../../shared/splendor-game.mjs'
import { SPLENDOR_GEMS } from '../../../../../shared/splendor-room.mjs'
import type { Language } from '../../../i18n/translations'
import { splendorRoomText, splendorText, type GemName } from '../i18n'
import { AssetDetails } from './AssetDetails'
import { Card } from './Card'
import { Gem } from './Gem'
import { Noble } from './Noble'

export function DevelopmentPiece({ card, language, className, wrapperClassName, motionKey, onActivate, hiddenReservation, affordable, showAffordableBadge }: {
  card: SplendorCard
  language: Language
  className?: string
  wrapperClassName?: string
  motionKey?: string
  onActivate?: () => void
  hiddenReservation?: boolean
  affordable?: boolean
  showAffordableBadge?: boolean
}) {
  const labels = splendorText[language]
  const roomLabels = splendorRoomText[language]
  const name = `${labels.level(card.tier)} · ${labels.gems[card.bonus]}`
  const artworkClassName = [className, affordable && 'splendor-affordable-card'].filter(Boolean).join(' ')
  const showBadge = affordable && showAffordableBadge
  return (
    <AssetDetails language={language}
      label={affordable ? `${name} · ${roomLabels.affordable}` : name}
      wrapperClassName={wrapperClassName}
      motionKey={motionKey}
      details={
        <>
          <DevelopmentDetails card={card} language={language} className="mt-2 border-t border-line pt-2" />
          {hiddenReservation && <p className="mt-2 mb-0 text-xs text-muted">{roomLabels.privateReservation}</p>}
        </>
      }
      onActivate={onActivate}
    >
      {hiddenReservation || showBadge ? (
        <span className="relative block w-full">
          <Card {...card} className={artworkClassName} alt="" />
          {showBadge && (
            <span aria-hidden="true" className="splendor-affordable-badge">
              <Check strokeWidth={3} />
            </span>
          )}
          {hiddenReservation && (
            <span aria-hidden="true" className="absolute right-1 bottom-1 grid size-6 place-items-center rounded-full border border-line bg-paper text-ink shadow-sm">
              <EyeOff size={14} />
            </span>
          )}
        </span>
      ) : <Card {...card} className={artworkClassName} alt="" />}
    </AssetDetails>
  )
}

function DevelopmentDetails({ card, language, className = '' }: {
  card: SplendorCard
  language: Language
  className?: string
}) {
  const labels = splendorText[language]
  return (
    <dl className={`grid gap-y-1.5 text-sm ${className}`}>
      <dt className="text-muted">{labels.prestige}</dt>
      <dd className="m-0 font-semibold">{card.prestigePoints}</dd>
      <dt className="text-muted">{labels.bonus}</dt>
      <dd className="m-0"><GemAmount gem={card.bonus} count={1} language={language} /></dd>
      <dt className="text-muted">{labels.cost}</dt>
      <dd className="m-0"><GemAmounts amounts={card.cost} language={language} /></dd>
    </dl>
  )
}

export function NoblePiece({ noble, language, className, motionKey }: {
  noble: SplendorNobleTile
  language: Language
  className?: string
  motionKey?: string
}) {
  const labels = splendorText[language]
  return (
    <AssetDetails language={language}
      label={labels.nobleNames[noble.id]}
      motionKey={motionKey}
      details={
        <dl className="mt-2 grid gap-y-1.5 border-t border-line pt-2">
          <dt className="text-muted">{labels.prestige}</dt>
          <dd className="m-0 font-semibold">{noble.prestigePoints}</dd>
          <dt className="text-muted">{labels.requirements}</dt>
          <dd className="m-0"><GemAmounts amounts={noble.requirements} language={language} /></dd>
        </dl>
      }
    >
      <Noble noble={noble.id} className={className} label="" />
    </AssetDetails>
  )
}

export function GemAmounts({ amounts, language, compact = false }: {
  amounts: Partial<Record<GemName, number>>
  language: Language
  compact?: boolean
}) {
  return (
    <span className="flex flex-wrap gap-x-2.5 gap-y-1">
      {SPLENDOR_GEMS.map((gem) => {
        const count = amounts[gem]
        return count ? <GemAmount key={gem} gem={gem} count={count} language={language} compact={compact} /> : null
      })}
    </span>
  )
}

function GemAmount({ gem, count, language, compact = false }: {
  gem: GemName; count: number; language: Language; compact?: boolean;
}) {
  const name = splendorText[language].gems[gem]
  return (
    <span className="inline-flex items-center gap-1 font-semibold">
      <Gem gem={gem} alt={compact ? name : ''} className="size-6 object-contain" />
      <span>{count}{compact ? '' : ` ${name}`}</span>
    </span>
  )
}
