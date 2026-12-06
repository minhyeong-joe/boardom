import type { ValeStanding } from '../../../../../shared/match-history'
import { formatMatchOutcome } from '../../../i18n/formatMatchOutcome'
import { translations } from '../../../i18n/translations'
import { CardRepo } from '../data/CardRepo'
import { useI18n } from '../i18n'
import { CardImage } from './CardStack'
import { ValePlayerAvatar } from './PlayerArea'
import '../sprites.css'

const medals = ['', '🥇', '🥈', '🥉']

export function ValeStandings({ players }: { players: ValeStanding[] }) {
  const { lang, t } = useI18n()
  return (
    <ol className="vale-game-surface m-0 flex list-none flex-col gap-3 p-0">
      {players.map((player, index) => {
        const { rank, status, displayName, avatarId, details } = player
        return (
          <li key={index} className="rounded-lg border border-line/50 bg-surface/60 p-3 sm:p-4">
            <div className="mb-3 flex items-center gap-2 sm:gap-3">
              {rank !== undefined && <span aria-hidden="true" className="shrink-0 text-xl">{medals[rank]}</span>}
              <span className={`shrink-0 text-xs font-semibold ${status === 'forfeited' ? 'text-danger-red' : 'text-muted'}`}>
                {formatMatchOutcome(player, lang)}
              </span>
              <ValePlayerAvatar player={{ avatarId, color: details.color }} size={28} />
              <span className="min-w-0 flex-1 wrap-anywhere text-sm font-semibold text-ink">
                {displayName ?? translations[lang].deletedPlayer}
              </span>
              <span className="shrink-0 text-right">
                <span className="text-lg font-bold text-warning">{details.score}</span>
                <span className="ml-1 text-xs text-muted">{t('pts')}</span>
              </span>
            </div>
            <p className="mt-0 mb-2 text-xs text-muted">{t('summoned')} ({details.summonedCardIds.length})</p>
            {details.summonedCardIds.length === 0 ? (
              <span className="text-xs text-muted">{t('none')}</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {details.summonedCardIds.map((id) => {
                  const card = CardRepo[id]
                  return card && <CardImage key={id} card={card} width={56} height={82} />
                })}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
