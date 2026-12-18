import { HatGlasses } from 'lucide-react'
import type { CodenamesStanding } from '../../../../shared/match-history'
import { CODENAMES_TEAMS } from '../../../../shared/codenames-room.mjs'
import { MatchPlayerName } from '../../components/MatchPlayerName'
import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { codenamesMatchOutcome, codenamesMatchText, codenamesPlayText, codenamesWaitingText } from './i18n'

const teamStyle = {
  red: 'border-danger-red/40 bg-danger-red/10 text-danger-red',
  blue: 'border-info-line bg-info-surface text-info',
}

export default function CodenamesStandings({ players, language }: {
  players: CodenamesStanding[]
  language: Language
}) {
  const labels = codenamesPlayText[language]
  const { teams } = codenamesWaitingText[language]
  const counts = players.find((player) => player.details.remainingAgents)?.details.remainingAgents

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {CODENAMES_TEAMS.map((team) => {
        const roster = players.filter((player) => player.details.team === team)
          .sort((a, b) => Number(b.details.role === 'spymaster') - Number(a.details.role === 'spymaster'))
        const remaining = counts?.[team]
        return (
          <section key={team} className={`overflow-hidden rounded-xl border ${teamStyle[team]}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-current/20 px-3 py-2">
              <h3 className="m-0 flex items-center gap-2 text-sm font-bold">
                <HatGlasses size={17} aria-hidden="true" />{teams[team]}
              </h3>
              <span className="rounded-full bg-paper px-2 py-1 text-xs font-semibold tabular-nums">
                {typeof remaining === 'number' ? labels.remaining(remaining) : codenamesMatchText[language].scoreUnavailable}
              </span>
            </header>
            <ul className="m-0 grid list-none gap-1.5 bg-paper p-2.5 text-ink">
              {roster.map((player, index) => (
                <li key={index} className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-2">
                  <MemberAvatar avatarId={player.avatarId} size={36} previewName={player.displayName} />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <MatchPlayerName player={player} language={language} className="text-sm font-bold" />
                    <span className="text-xs text-muted">{labels[player.details.role]}</span>
                  </span>
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${player.rank === 1 ? 'bg-positive-surface text-positive' : 'bg-raised text-muted'}`}>
                    {codenamesMatchOutcome(player, language, player.details.endReason)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
