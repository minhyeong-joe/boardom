import { GameAssetDetails } from '../../components/GameAssetDetails'
import type { Language } from '../../i18n/translations'
import { cardBack, coin, coupRoleImages } from './assets'
import { coupText } from './i18n'
import type { CoupInfluence } from './pieces'

type Localized = { language: Language }

export function CoupInfluenceCard({ influence, language }: Localized & { influence: CoupInfluence }) {
  const text = coupText[language]
  const frame = 'block aspect-[2/3] w-full rounded-lg border border-line bg-paper object-fill shadow-sm'

  if (influence.kind === 'face-down') {
    return <img src={cardBack} alt={text.faceDown} draggable={false} decoding="async"
      data-influence={influence.kind} className={`${frame} max-w-36`} />
  }

  const role = text.roles[influence.role]
  const revealed = influence.kind === 'revealed'
  return (
    <GameAssetDetails language={language} label={revealed ? text.revealedRole(role) : role}
      details={<span className="mt-1 block font-normal text-muted">{text.abilities[influence.role]}</span>}
      wrapperClassName="w-full max-w-36" wrapperAttributes={{ 'data-influence': influence.kind }}>
      <img src={coupRoleImages[influence.role]} alt="" draggable={false} decoding="async"
        className={`${frame} ${revealed ? 'grayscale' : ''}`} />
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

  return (
    <figure className="m-0 flex min-w-0 items-center gap-2.5">
      <span className="relative block aspect-[2/3] w-9 shrink-0" aria-hidden="true">
        {count > 1 && <span className="absolute inset-0 translate-0.5 rounded border border-line bg-raised" />}
        {count > 0 ? (
          <img src={cardBack} alt="" draggable={false} decoding="async"
            className="relative block size-full rounded border border-line bg-paper object-contain" />
        ) : <span className="block size-full rounded border border-dashed border-line" />}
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
    <figure className="m-0 flex min-w-0 items-center gap-2.5">
      <span className="w-10 shrink-0"><CoupCoin language={language} decorative /></span>
      <figcaption className="text-sm leading-tight font-semibold text-ink">{coupText[language].treasury}</figcaption>
    </figure>
  )
}
