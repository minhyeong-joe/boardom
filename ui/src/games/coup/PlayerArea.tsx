import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { CoupCoinCount, CoupInfluenceCard } from './GamePieces'
import { coupText } from './i18n'
import type { CoupInfluence } from './pieces'

export type CoupPlayerView = {
  id: string
  name: string
  avatarId?: string
  coins: number
  influence: readonly [CoupInfluence, CoupInfluence]
  isTurn?: boolean
  isTarget?: boolean
  isResponding?: boolean
  isEliminated?: boolean
}

export function CoupPlayerArea({ player, language, local = false }: {
  player: CoupPlayerView
  language: Language
  local?: boolean
}) {
  const text = coupText[language]
  const statuses = player.isEliminated ? [text.eliminated] : [
    player.isTurn && text.turn,
    player.isTarget && text.target,
    player.isResponding && text.responding,
  ].filter(status => typeof status === 'string')

  return (
    <section aria-label={local ? `${player.name} · ${text.you}` : player.name}
      data-current={player.isTurn && !player.isEliminated ? 'true' : undefined}
      className="grid min-w-0 content-start gap-2 rounded-xl border border-line bg-paper p-2.5 data-[current]:border-info-line data-[current]:bg-info-surface">
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <MemberAvatar avatarId={player.avatarId} size={28} />
          <h3 className="min-w-0 text-sm leading-tight font-semibold text-ink [overflow-wrap:anywhere]">
            {player.name}
            {local && <span className="ms-1 text-xs font-medium text-muted">({text.you})</span>}
          </h3>
        </div>
        <CoupCoinCount count={player.coins} language={language} />
      </header>

      {statuses.length > 0 && <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
        {statuses.map(status => <li key={status} className="rounded-full border border-line bg-surface px-2 py-0.5 text-xs text-ink">{status}</li>)}
      </ul>}

      <div className={`mx-auto grid w-full grid-cols-2 items-start gap-2 ${local ? 'max-w-64' : 'max-w-44'}`}>
        <CoupInfluenceCard influence={player.influence[0]} language={language} />
        <CoupInfluenceCard influence={player.influence[1]} language={language} />
      </div>
    </section>
  )
}
