import type { CoupHistoryDetails, CoupStats } from '../../../../shared/match-history'
import type { Language } from '../../i18n/translations'
import { coupMatchText, coupText } from './i18n'
import { CoupInfluenceCard } from './GamePieces'

export function CoupResultCards({ influence, language }: {
  influence: NonNullable<CoupHistoryDetails['influence']>
  language: Language
}) {
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,4.5rem))] gap-2">
      {influence.map((card, slot) => <figure key={slot} className="m-0 grid justify-items-center gap-1 text-center">
        <CoupInfluenceCard influence={card} language={language} />
        <figcaption className="text-xs font-semibold wrap-anywhere">{coupText[language].roles[card.role]}</figcaption>
      </figure>)}
    </div>
  )
}

export function CoupStatsList({ stats, language }: { stats: CoupStats; language: Language }) {
  const text = coupMatchText[language]
  return (
    <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 border-t border-line pt-2 text-xs">
      <dt>{text.challengedStat}</dt><dd className="m-0 text-end tabular-nums">{stats.challenged}</dd>
      <dt>{text.bluffsStat}</dt><dd className="m-0 text-end tabular-nums">{stats.successfulBluffs} / {stats.bluffs}</dd>
      <dt>{text.challengesStat}</dt><dd className="m-0 text-end tabular-nums">{stats.successfulChallenges} / {stats.challenges}</dd>
    </dl>
  )
}
