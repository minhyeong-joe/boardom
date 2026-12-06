import type { SplendorGem, SplendorStanding } from '../../../../shared/splendor-match'
import { MemberAvatar } from '../../components/MemberAvatar'
import { formatMatchOutcome } from '../../i18n/formatMatchOutcome'
import { translations, type Language } from '../../i18n/translations'

const gems = {
  diamond: { swatch: '#e0e6eb', en: 'Diamond', ko: '다이아몬드' },
  sapphire: { swatch: '#447cc4', en: 'Sapphire', ko: '사파이어' },
  emerald: { swatch: '#459471', en: 'Emerald', ko: '에메랄드' },
  ruby: { swatch: '#be505c', en: 'Ruby', ko: '루비' },
  onyx: { swatch: '#3d4149', en: 'Onyx', ko: '오닉스' },
} satisfies Record<SplendorGem, Record<Language | 'swatch', string>>

function GemDot({ gem }: { gem: SplendorGem }) {
  return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: gems[gem].swatch }} />
}

export default function SplendorStandings({ players, language }: { players: SplendorStanding[]; language: Language }) {
  const messages = translations[language]
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {players.map((player, index) => (
        <li key={index} className="rounded-lg border border-line bg-paper p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs font-bold text-muted">{formatMatchOutcome(player, language)}</span>
            {player.avatarId && <MemberAvatar avatarId={player.avatarId} size={28} />}
            <strong className="min-w-0 flex-1 wrap-anywhere text-sm">{player.displayName ?? messages.deletedPlayer}</strong>
            <span className="shrink-0 text-sm text-muted">
              <strong className="mr-1 text-lg text-warning">{player.details.prestigePoints}</strong>{messages.splendorPrestige}
            </span>
          </div>
          <h4 className="mb-1.5 mt-3 text-xs font-semibold text-muted">{messages.splendorDevelopments} ({player.details.purchasedCards.length})</h4>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {player.details.purchasedCards.map(({ bonus, tier, prestigePoints }, cardIndex) => (
              <li key={cardIndex} className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs">
                <GemDot gem={bonus} />
                {gems[bonus][language]} · {messages.splendorTier} {tier} · {prestigePoints} {messages.splendorPrestige}
              </li>
            ))}
          </ul>
          <h4 className="mb-1.5 mt-3 text-xs font-semibold text-muted">{messages.splendorNobles} ({player.details.claimedNobles.length})</h4>
          {player.details.claimedNobles.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {player.details.claimedNobles.map(({ requirements, prestigePoints }, nobleIndex) => (
                <li key={nobleIndex} className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-warning-line bg-warning-surface px-2 py-1 text-xs">
                  {Object.entries(requirements).map(([key, count]) => {
                    const gem = key as SplendorGem
                    return <span key={gem} className="inline-flex items-center gap-1"><GemDot gem={gem} />{count} {gems[gem][language]}</span>
                  })}
                  <strong>{prestigePoints} {messages.splendorPrestige}</strong>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  )
}
