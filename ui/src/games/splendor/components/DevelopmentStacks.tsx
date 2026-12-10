import { X } from 'lucide-react'
import { useId, useState } from 'react'
import type { SplendorCard } from '../../../../../shared/splendor-game.mjs'
import type { SplendorDevelopment } from '../../../../../shared/splendor-match'
import { SPLENDOR_GEMS } from '../../../../../shared/splendor-room.mjs'
import { ModalDialog } from '../../../components/ModalDialog'
import type { Language } from '../../../i18n/translations'
import { splendorLobbyText, splendorRoomText, splendorText } from '../i18n'
import { AssetDetails } from './AssetDetails'
import { Card } from './Card'
import { DevelopmentPiece } from './GamePieces'
import { Gem } from './Gem'
import './development-stacks.css'

function groupByBonus<CardType extends SplendorDevelopment>(cards: CardType[]) {
  return SPLENDOR_GEMS.flatMap((bonus) => {
    const developments = cards.filter((card) => card.bonus === bonus)
    return developments.length ? [{ bonus, cards: developments }] : []
  })
}

export function ResultDevelopmentStacks({ cards, language }: {
  cards: (SplendorCard | SplendorDevelopment)[]
  language: Language
}) {
  const text = splendorText[language]
  return (
    <div className="splendor-development-stacks" data-large="true">
      {groupByBonus(cards).map(({ bonus, cards }) => (
        <div key={bonus} className="splendor-development-stack" role="group" aria-label={text.gems[bonus]}>
          {cards.map((card, index) => 'id' in card ? (
            <DevelopmentPiece key={card.id} card={card} language={language} className="splendor-stacked-card"
              wrapperClassName="splendor-inspectable-card relative w-full" />
          ) : (
            <AssetDetails language={language} key={index} wrapperClassName="splendor-inspectable-card relative w-full"
              label={`${text.level(card.tier)} · ${text.gems[card.bonus]}`}
              details={<p className="mt-2 mb-0 text-sm text-muted">{text.prestige} {card.prestigePoints}<br />{splendorRoomText[language].legacyArtwork}</p>}>
              <span className="splendor-stacked-card box-border rounded-[8%/6%] border border-line bg-surface p-1">
                <span className="flex items-center justify-between gap-0.5 text-xs font-semibold">
                  {card.prestigePoints}<Gem gem={card.bonus} alt="" className="size-4 max-w-1/2 object-contain" />
                </span>
              </span>
            </AssetDetails>
          ))}
        </div>
      ))}
    </div>
  )
}

export function DevelopmentStacks({ cards, playerName, language, large = false, motionOwnerId }: {
  cards: SplendorCard[]
  playerName: string
  language: Language
  large?: boolean
  motionOwnerId?: string
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const labels = splendorRoomText[language]
  const text = splendorText[language]
  const groups = groupByBonus(cards)

  return (
    <>
      <div className="splendor-development-stacks" data-large={large}>
        {groups.map(({ bonus, cards }) => (
          <button
            key={bonus}
            type="button"
            className="splendor-development-stack focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue"
            aria-label={labels.openDevelopmentStack(text.gems[bonus], cards.length)}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            {cards.map((card) => large
              ? <Card key={card.id} {...card} className="splendor-stacked-card" alt=""
                motionKey={motionOwnerId ? `owned-development:${motionOwnerId}:${card.id}` : undefined} />
              : (
                <span key={card.id} className="splendor-development-header" aria-hidden="true">
                  <span>{card.prestigePoints}</span>
                  <Gem gem={card.bonus} alt="" />
                </span>
              ))}
          </button>
        ))}
      </div>
      {open && (
        <ModalDialog
          titleId={titleId}
          className="m-auto max-h-[calc(100dvh-2rem)] w-2xl max-w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
          onClose={() => setOpen(false)}
          initialFocus="[data-collection-close]"
        >
          <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
            <h2 id={titleId} className="m-0 min-w-0 text-base font-semibold wrap-anywhere">
              {labels.developmentCollection(playerName)}
            </h2>
            <button
              type="button"
              aria-label={splendorLobbyText[language].close}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-ink hover:bg-raised"
              data-collection-close
              onClick={() => setOpen(false)}
            ><X size={18} aria-hidden="true" /></button>
          </header>
          <div className="grid gap-4 p-4">
            {groups.map(({ bonus, cards }) => (
              <section key={bonus}>
                <h3 className="mt-0 mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <Gem gem={bonus} alt="" className="size-5" />{text.gems[bonus]}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {cards.map((card) => (
                    <DevelopmentPiece key={card.id} card={card} language={language} className="w-19 sm:w-26" />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </ModalDialog>
      )}
    </>
  )
}
