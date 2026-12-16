import type { MatchStanding } from '../../../shared/match-history'
import { translations, type Language } from '../i18n/translations'

export function MatchPlayerName({ player, language, className }: {
  player: Pick<MatchStanding, 'displayName' | 'isHistoryPlayer'>
  language: Language
  className: string
}) {
  return (
    <span aria-current={player.isHistoryPlayer} className={`wrap-anywhere aria-[current=true]:font-bold aria-[current=true]:text-positive ${className}`}>
      {player.displayName ?? translations[language].deletedPlayer}
    </span>
  )
}
