import type { ReactNode } from 'react'
import type { MatchStanding } from '../../../shared/match-history'
import { formatMatchOutcome } from '../i18n/formatMatchOutcome'
import { translations, type Language } from '../i18n/translations'

export function MatchStandingsList<Player extends MatchStanding>({
  players, language, className, itemClassName, renderPlayer,
}: {
  players: Player[]
  language: Language
  className?: string
  itemClassName: string
  renderPlayer: (player: Player, labels: { outcome: string; displayName: string }) => ReactNode
}) {
  return (
    <ol className={`${className ? `${className} ` : ''}m-0 flex list-none flex-col gap-3 p-0`}>
      {players.map((player, index) => (
        <li key={index} className={`rounded-lg border ${itemClassName} p-3 sm:p-4`}>
          {renderPlayer(player, {
            outcome: formatMatchOutcome(player, language),
            displayName: player.displayName ?? translations[language].deletedPlayer,
          })}
        </li>
      ))}
    </ol>
  )
}
