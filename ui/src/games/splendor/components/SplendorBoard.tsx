import type { SplendorGameState } from '../../../../../shared/splendor-game.mjs'
import {
  SPLENDOR_MARKET_SIZE, SPLENDOR_MAX_NOBLES, SPLENDOR_TIERS,
} from '../../../../../shared/splendor-room.mjs'
import type { Language } from '../../../i18n/translations'
import { splendorRoomText, splendorText } from '../i18n'
import { AssetDetails } from './AssetDetails'
import { Card } from './Card'
import { DevelopmentPiece, NoblePiece } from './GamePieces'
import type { CardActionTarget } from './SplendorCardActions'
import { SplendorGemSupply, type GemSelection } from './SplendorGemSupply'

export function SplendorBoard({ game, language, onTakeGems, onOpenCard }: {
  game: SplendorGameState | null
  language: Language
  onTakeGems?: (tokens: GemSelection) => Promise<boolean>
  onOpenCard?: (target: CardActionTarget) => void
}) {
  const labels = splendorRoomText[language]
  const text = splendorText[language]
  const affordable = new Set(game?.phase === 'finished' ? [] : game?.you?.affordableMarketCardIds)

  return (
    <section className="splendor-market" aria-label={labels.board}>
      <div className="splendor-nobles" aria-label={labels.nobles}>
        {game
          ? game.nobles.map((noble) => <NoblePiece key={noble.id} noble={noble} language={language} className="splendor-noble" motionKey={`board-noble:${noble.id}`} />)
          : Array.from({ length: SPLENDOR_MAX_NOBLES }, (_, index) => <span key={index} className="splendor-placeholder splendor-noble" />)}
      </div>

      {SPLENDOR_TIERS.map((tier) => {
        const level = text.level(tier)
        const remaining = game?.remaining[tier]
        const deckLabel = remaining === undefined ? level : labels.deckCount(level, remaining)
        const deck = (
          <>
            {remaining === 0
              ? <span className="splendor-placeholder splendor-market-card" />
              : <Card tier={tier} alt="" className="splendor-market-card" />}
            {remaining !== undefined && <span className="splendor-token-count" aria-hidden="true">{remaining}</span>}
          </>
        )
        return (
          <div key={tier} className="splendor-market-row" aria-label={level}>
            <div className="splendor-deck" data-splendor-motion={`deck:${tier}`}>
              <span className="splendor-level" aria-hidden="true">{level}</span>
              {onOpenCard && remaining ? (
                <button
                  type="button"
                  className="relative block w-full cursor-pointer rounded-lg border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue"
                  aria-label={deckLabel}
                  aria-haspopup="dialog"
                  onClick={() => onOpenCard({ source: 'deck', tier })}
                >{deck}</button>
              ) : (
                <AssetDetails language={language} label={deckLabel} wrapperClassName="w-full">{deck}</AssetDetails>
              )}
            </div>
            {Array.from({ length: SPLENDOR_MARKET_SIZE }, (_, index) => {
              const card = game?.market[tier][index]
              return card
                ? (
                  <DevelopmentPiece
                    key={card.id}
                    card={card}
                    language={language}
                    className="splendor-market-card"
                    motionKey={`market:${card.id}`}
                    affordable={affordable.has(card.id)}
                    showAffordableBadge
                    onActivate={onOpenCard ? () => onOpenCard({ source: 'market', cardId: card.id }) : undefined}
                  />
                )
                : <span key={index} className="splendor-placeholder splendor-market-card" />
            })}
          </div>
        )
      })}

      <SplendorGemSupply
        key={onTakeGems && game ? `${game.matchId}:${game.revision}` : 'view'}
        game={game}
        language={language}
        onTake={onTakeGems}
      />
    </section>
  )
}
