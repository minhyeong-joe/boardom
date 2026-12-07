import type { SplendorGem, SplendorStanding } from '../../../../shared/splendor-match'
import { MemberAvatar } from '../../components/MemberAvatar'
import { formatMatchOutcome } from '../../i18n/formatMatchOutcome'
import { translations, type Language } from '../../i18n/translations'
import { splendorText } from './i18n'

const gemSwatches = {
  diamond: '#e0e6eb',
  sapphire: '#447cc4',
  emerald: '#459471',
  ruby: '#be505c',
  onyx: '#3d4149',
} satisfies Record<SplendorGem, string>

function GemDot({ gem }: { gem: SplendorGem }) {
  return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: gemSwatches[gem] }} />
}

export default function SplendorStandings({ players, language }: { players: SplendorStanding[]; language: Language }) {
  const labels = splendorText[language]
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {players.map((player, index) => (
        <li key={index} className="rounded-lg border border-line bg-paper p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs font-bold text-muted">{formatMatchOutcome(player, language)}</span>
            {player.avatarId && <MemberAvatar avatarId={player.avatarId} size={28} />}
            <strong className="min-w-0 flex-1 wrap-anywhere text-sm">{player.displayName ?? translations[language].deletedPlayer}</strong>
            <span className="shrink-0 text-sm text-muted">
              <strong className="mr-1 text-lg text-warning">{player.details.prestigePoints}</strong>{labels.historyPrestige}
            </span>
          </div>
          <h4 className="mb-1.5 mt-3 text-xs font-semibold text-muted">{labels.purchasedDevelopments} ({player.details.purchasedCards.length})</h4>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {player.details.purchasedCards.map(({ bonus, tier, prestigePoints }, cardIndex) => (
              <li key={cardIndex} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs">
                <GemDot gem={bonus} />
                {labels.gems[bonus]} · {labels.historyTier} {tier} · {prestigePoints} {labels.historyPrestige}
              </li>
            ))}
          </ul>
          <h4 className="mb-1.5 mt-3 text-xs font-semibold text-muted">{labels.claimedNobles} ({player.details.claimedNobles.length})</h4>
          {player.details.claimedNobles.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {player.details.claimedNobles.map(({ requirements, prestigePoints }, nobleIndex) => (
                <li key={nobleIndex} className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-warning-line bg-warning-surface px-2 py-1 text-xs">
                  {Object.entries(requirements).map(([key, count]) => {
                    const gem = key as SplendorGem
                    return <span key={gem} className="inline-flex items-center gap-1"><GemDot gem={gem} />{count} {labels.gems[gem]}</span>
                  })}
                  <strong>{prestigePoints} {labels.historyPrestige}</strong>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  )
}
