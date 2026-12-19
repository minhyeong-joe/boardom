import { GameAssetDetails } from '../../components/GameAssetDetails'
import type { Language } from '../../i18n/translations'
import { cardBack, coin, coupRoleImages } from './assets'
import { coupText } from './i18n'
import type { CoupInfluence } from './pieces'

type Localized = { language: Language }

export function CoupInfluenceCard({ influence, language, revealEventId, highlighted, shownProof = false }: Localized & {
  influence: CoupInfluence; revealEventId?: number; highlighted?: boolean; shownProof?: boolean
}) {
  const text = coupText[language]
  const frame = 'block aspect-[2/3] w-full rounded-lg border border-line bg-paper object-contain shadow-sm'

  if (influence.kind === 'face-down') {
    return <img src={cardBack} alt={text.faceDown} draggable={false} decoding="async"
      data-influence={influence.kind} className={`${frame} max-w-36`} />
  }

  const role = text.roles[influence.role]
  const revealed = influence.kind === 'revealed'
  return (
    <GameAssetDetails language={language} label={revealed ? text.revealedRole(role) : shownProof ? `${role} · ${text.shownProof}` : role}
      details={<span className="mt-1 block font-normal text-muted">{text.abilities[influence.role]}</span>}
      wrapperClassName="w-full max-w-36" wrapperAttributes={{
        'data-influence': shownProof ? 'proof' : influence.kind, 'data-claim-match': highlighted ? 'true' : undefined,
      }}>
      <span key={revealEventId} className={`relative block w-full rounded-lg ${revealEventId ? 'coup-card-reveal' : ''} ${highlighted || shownProof ? 'ring-2 ring-focus-blue ring-offset-2 ring-offset-paper' : ''}`}>
        <img src={coupRoleImages[influence.role]} alt="" draggable={false} decoding="async"
          className={`${frame} ${revealed ? 'grayscale' : ''}`} />
        {revealEventId && <img src={cardBack} alt="" draggable={false}
          className={`coup-reveal-back pointer-events-none absolute inset-0 ${frame}`} />}
        {(revealed || shownProof) && <span aria-hidden="true" className="absolute inset-x-1 bottom-1 rounded bg-canvas/95 px-0.5 py-0.5 text-center text-[0.65rem] font-semibold text-ink">
          {shownProof ? text.shownProof : text.revealed}
        </span>}
      </span>
    </GameAssetDetails>
  )
}

export function CoupCoin({ language, decorative = false }: Localized & { decorative?: boolean }) {
  return <img src={coin} alt={decorative ? '' : coupText[language].coins(1)} draggable={false} decoding="async"
    className="block aspect-square w-full object-contain" />
}

export function CoupCoinCount({ count, language }: Localized & { count: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-sm font-semibold text-ink tabular-nums">
      <span className="w-5"><CoupCoin language={language} decorative /></span>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{coupText[language].coins(count)}</span>
    </span>
  )
}

export function CoupCourtDeck({ count, language }: Localized & { count: number }) {
  const text = coupText[language]
  const offsets = ['translate-1', 'translate-0.5', 'translate-0'].slice(-Math.min(Math.max(count, 1), 3))

  return (
    <figure data-coup-court className="m-0 flex min-w-0 items-center gap-2.5">
      <span className="relative block aspect-[2/3] w-9 shrink-0" aria-hidden="true">
        {count > 0 ? offsets.map(offset => (
          <img key={offset} src={cardBack} alt="" draggable={false} decoding="async"
            className={`absolute inset-0 size-full rounded border border-line bg-paper object-contain ${offset}`} />
        )) : <span className="block size-full rounded border border-dashed border-line" />}
      </span>
      <figcaption className="grid text-sm leading-tight text-ink">
        <span className="font-semibold">{text.court}</span>
        <span className="text-xs text-muted tabular-nums">{text.courtCards(count)}</span>
      </figcaption>
    </figure>
  )
}

export function CoupTreasury({ language }: Localized) {
  return (
    <figure data-coup-treasury className="m-0 flex min-w-0 items-center gap-2.5">
      <span className="w-10 shrink-0"><CoupCoin language={language} decorative /></span>
      <figcaption className="text-sm leading-tight font-semibold text-ink">{coupText[language].treasury}</figcaption>
    </figure>
  )
}
