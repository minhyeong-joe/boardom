import type { ValeStanding } from '../../../../../shared/match-history'
import { MatchPlayerName } from '../../../components/MatchPlayerName'
import { MatchStandingsList } from '../../../components/MatchStandingsList'
import { CardRepo } from '../data/CardRepo'
import { useI18n } from '../i18n'
import { CardImage } from './CardStack'
import { ValePlayerAvatar } from './PlayerArea'
import '../sprites.css'

const medals = ['', '🥇', '🥈', '🥉']

export function ValeStandings({ players }: { players: ValeStanding[] }) {
  const { lang, t } = useI18n()
  return (
    <MatchStandingsList
      players={players}
      language={lang}
      className="vale-game-surface"
      itemClassName="border-line/50 bg-surface/60"
      renderPlayer={({ rank, status, avatarId, details, displayName, isHistoryPlayer }, outcome) => (
        <>
          <div className="mb-3 flex items-center gap-2 sm:gap-3">
            {rank !== undefined && <span aria-hidden="true" className="shrink-0 text-xl">{medals[rank]}</span>}
            <span className={`shrink-0 text-xs font-semibold ${status === 'forfeited' ? 'text-danger-red' : 'text-muted'}`}>
              {outcome}
            </span>
            <ValePlayerAvatar player={{ avatarId, color: details.color }} size={36} previewName={displayName} />
            <MatchPlayerName player={{ displayName, isHistoryPlayer }} language={lang} className="min-w-0 flex-1 text-sm font-semibold text-ink" />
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
        </>
      )}
    />
  )
}
