import { Search } from 'lucide-react'
import { useState } from 'react'
import { GamePieceDetailsDialog } from '../../components/GamePieceDetailsDialog'
import { translateRoom } from '../../i18n/roomText'
import type { Language } from '../../i18n/translations'
import { cardArtwork, cardKinds, type CardKind } from './cards'
import { cardText, guideText } from './i18n'

export default function CardLibrary({ language }: { language: Language }) {
  const text = guideText[language]
  const { cards } = cardText[language]
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<CardKind>()
  const term = query.trim().toLocaleLowerCase(language)
  const visible = cardKinds.filter(kind => cards[kind].toLocaleLowerCase(language).includes(term) ||
    cardText.en.cards[kind].toLowerCase().includes(term))

  return <div className="grid gap-4">
    <div className="relative w-full min-w-0 max-w-sm">
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input type="search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder={text.search} aria-label={text.search}
        className="box-border min-h-11 w-full appearance-none rounded-lg border border-field-line bg-field py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted" />
    </div>
    {visible.length ? <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,7.5rem),1fr))] gap-3 p-0 sm:gap-4">
      {visible.map(kind => <li key={kind} className="min-w-0">
        <button type="button" aria-haspopup="dialog" aria-label={cards[kind]} onClick={() => setSelected(kind)}
          className="group flex h-full w-full cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface p-3 text-center text-ink hover:border-action-green hover:bg-raised">
          <img src={cardArtwork[kind][0]} alt="" loading="lazy" className="aspect-[5/7] w-full max-w-36 rounded-md object-contain" />
          <strong className="text-sm leading-tight">{cards[kind]}</strong>
          <span className="text-xs text-muted">{text.artworkCount(cardArtwork[kind].length)}</span>
        </button>
      </li>)}
    </ul> : <p role="status" className="m-0 text-muted">{text.empty}</p>}
    {selected && <CardDetails key={selected} kind={selected} language={language} onClose={() => setSelected(undefined)} />}
  </div>
}

function CardDetails({ kind, language, onClose }: { kind: CardKind; language: Language; onClose: () => void }) {
  const [variant, setVariant] = useState(0)
  const text = guideText[language]
  const { cards, effects } = cardText[language]
  const art = cardArtwork[kind]

  return <GamePieceDetailsDialog title={cards[kind]} closeLabel={translateRoom(language, 'close')} onClose={onClose}>
    <div className="mt-3 grid gap-3">
      <img src={art[variant]} alt={`${cards[kind]} · ${text.variant(variant + 1)}`}
        className="mx-auto block w-auto max-w-full rounded-[6%/4.3%] object-contain [height:min(55dvh,26rem)]" />
      <p className="m-0 text-sm leading-relaxed">{effects[kind]}</p>
      {art.length > 1 && <div className="grid gap-2">
        <p className="m-0 text-xs text-muted">{text.sameEffect}</p>
        <div role="group" aria-label={text.artwork} className="flex flex-wrap gap-1.5">
          {art.map((src, index) => <button type="button" key={src} onClick={() => setVariant(index)}
            aria-label={text.variant(index + 1)} aria-pressed={variant === index}
            className="grid w-11 cursor-pointer place-items-center rounded-md border border-line bg-surface p-1 hover:bg-raised aria-pressed:border-action-green aria-pressed:bg-selected">
            <img src={src} alt="" loading="lazy" className="aspect-[5/7] w-full rounded-sm object-contain" />
          </button>)}
        </div>
      </div>}
    </div>
  </GamePieceDetailsDialog>
}
