import { Trophy } from 'lucide-react'
import type { SplendorStanding } from '../../../../shared/splendor-match'
import { MatchPlayerName } from '../../components/MatchPlayerName'
import { MatchStandingsList } from '../../components/MatchStandingsList'
import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { AssetDetails } from './components/AssetDetails'
import { ResultDevelopmentStacks } from './components/DevelopmentStacks'
import { GemAmounts, NoblePiece } from './components/GamePieces'
import { splendorRoomText, splendorText } from './i18n'

export default function SplendorStandings({ players, language }: { players: SplendorStanding[]; language: Language }) {
  const labels = splendorRoomText[language]
  const text = splendorText[language]
  return (
    <MatchStandingsList players={players} language={language} itemClassName="border-line bg-paper"
      renderPlayer={({ avatarId, details, displayName, isHistoryPlayer }, outcome) => (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold text-muted">{outcome}</span>
            {avatarId && <MemberAvatar avatarId={avatarId} size={36} previewName={displayName} />}
            <MatchPlayerName player={{ displayName, isHistoryPlayer }} language={language} className="min-w-0 flex-1 font-bold" />
            <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-warning">
              <Trophy size={16} aria-hidden="true" />{labels.prestige} {details.prestigePoints}
            </span>
          </div>
          <h3 className="mt-3 mb-1 text-xs font-semibold text-muted">{labels.developments} ({details.purchasedCards.length})</h3>
          {details.purchasedCards.length > 0
            ? <ResultDevelopmentStacks cards={details.purchasedCards} language={language} />
            : <p className="m-0 text-xs text-muted">{labels.emptyCards}</p>}
          <h3 className="mt-3 mb-1 text-xs font-semibold text-muted">{labels.visitedNobles} ({details.claimedNobles.length})</h3>
          {details.claimedNobles.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {details.claimedNobles.map((noble, index) => 'id' in noble ? (
                <NoblePiece key={noble.id} noble={noble} language={language} className="w-12 rounded-md sm:w-16" />
              ) : (
                <AssetDetails language={language} key={index} label={labels.legacyArtwork} details={(
                  <div className="mt-2 grid gap-1">
                    <span>{text.prestige} {noble.prestigePoints}</span>
                    <span>{text.requirements}</span>
                    <GemAmounts amounts={noble.requirements} language={language} />
                  </div>
                )}>
                  <span className="grid aspect-square w-12 place-items-center rounded-md border border-line bg-surface text-warning sm:w-16">
                    <Trophy size={18} aria-hidden="true" />
                  </span>
                </AssetDetails>
              ))}
            </div>
          ) : <p className="m-0 text-xs text-muted">{labels.emptyVisitedNobles}</p>}
        </>
      )}
    />
  )
}
