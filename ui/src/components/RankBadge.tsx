import { Medal, Trophy } from 'lucide-react'
import { formatMatchOutcome } from '../i18n/formatMatchOutcome'
import type { Language } from '../i18n/translations'

export function RankBadge({ rank, language }: { rank: number; language: Language }) {
  return (
    <span className="grid h-10 w-12 shrink-0 place-content-center justify-items-center rounded-lg bg-paper font-bold tabular-nums">
      {rank === 1 && <Trophy size={17} className="text-warning" aria-hidden="true" />}
      {(rank === 2 || rank === 3) && (
        <Medal size={15} className={rank === 3 ? 'text-[#a96d3e]' : 'text-muted'} aria-hidden="true" />
      )}
      <span aria-hidden="true">{rank}</span>
      <span className="sr-only">{formatMatchOutcome({ rank }, language)}</span>
    </span>
  )
}
