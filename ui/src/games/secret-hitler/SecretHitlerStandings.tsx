import type { SecretHitlerStanding } from '../../../../shared/match-history'
import { MatchPlayerName } from '../../components/MatchPlayerName'
import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { IdentityCard } from './GamePieces'
import { secretHitlerMatchText } from './i18n'
import { identityFor } from './pieces'

const parties = ['liberal', 'fascist'] as const
const partyStyles = {
  liberal: 'border-info-line bg-info-surface text-info',
  fascist: 'border-danger-red/40 bg-danger-red/10 text-danger-red',
}

export default function SecretHitlerStandings({ players, language }: {
  players: SecretHitlerStanding[]
  language: Language
}) {
  const labels = secretHitlerMatchText[language]
  const nextPortrait = { liberal: 0, fascist: 0, hitler: 0 }
  const roster = players.map((player) => {
    const { role } = player.details
    const identity = identityFor(role, nextPortrait[role]++)
    return { player, identity, party: role === 'liberal' ? 'liberal' : 'fascist' }
  })
  const winningParty = roster.find(({ player }) => player.rank === 1)?.party

  return (
    <div className="grid items-start gap-3 sm:grid-cols-2">
      {parties.map((party) => (
        <section key={party} className={`min-w-0 rounded-xl border ${partyStyles[party]}`}>
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-current/20 px-3 py-2">
            <h3 className="m-0 text-sm font-bold">{labels.parties[party]}</h3>
            {winningParty && (
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${winningParty === party ? 'bg-positive-surface text-positive' : 'bg-raised text-muted'}`}>
                {winningParty === party ? labels.win : labels.loss}
              </span>
            )}
          </header>
          <ul className="m-0 grid list-none gap-2 p-2.5 text-ink">
            {roster.filter((entry) => entry.party === party).map(({ player, identity }, index) => (
              <li key={index} className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-paper p-2">
                <div className="w-14 shrink-0 sm:w-16">
                  <IdentityCard identity={identity} language={language} />
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <MemberAvatar avatarId={player.avatarId} size={36} previewName={player.displayName} />
                  <MatchPlayerName player={player} language={language} className="text-sm font-bold" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
