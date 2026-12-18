import { Layers, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import type { SplendorGameState, SplendorPublicReservation } from '../../../../../shared/splendor-game.mjs'
import { SPLENDOR_GEMS, SPLENDOR_TOKEN_LIMIT } from '../../../../../shared/splendor-room.mjs'
import { IdleIndicator } from '../../../components/IdleIndicator'
import { MemberAvatar } from '../../../components/MemberAvatar'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { splendorLobbyText, splendorRoomText, splendorText } from '../i18n'
import { useSplendorPlay, type SplendorRoomDetail } from '../playContext'
import { AssetDetails } from './AssetDetails'
import { Card } from './Card'
import { DevelopmentStacks } from './DevelopmentStacks'
import { DevelopmentPiece, NoblePiece } from './GamePieces'
import { Gem } from './Gem'
import type { CardActionTarget } from './SplendorCardActions'

type Player = SplendorRoomDetail['players'][number]
type PlayerState = SplendorGameState['players'][number]

export function PrestigeBadge({ label, points }: { label: string; points: number }) {
  return (
    <span className="splendor-prestige">
      <Trophy size={16} aria-hidden="true" />
      {label}
      <strong>{points}</strong>
    </span>
  )
}

export function SplendorPlayers({ players, hostId, game, waiting, onOpenProfile }: {
  players: Player[]
  hostId: string
  game: SplendorGameState | null
  waiting: boolean
  onOpenProfile: (userId: string) => void
}) {
  const { language, user } = useSplendorPlay()
  const labels = splendorLobbyText[language]
  const roomLabels = splendorRoomText[language]
  const membersById = new Map(players.map((player) => [player.userId, player]))
  const seatedPlayers = game?.seatUserIds?.flatMap((userId) => {
    const member = membersById.get(userId)
    return member ? [member] : []
  }) ?? players

  return (
    <ul className="splendor-players" aria-label={labels.players}>
      {seatedPlayers.map((player) => {
        const state = game?.players.find(({ userId }) => userId === player.userId)
        const isSelf = player.userId === user.id
        const isTurn = !waiting && game?.activePlayerId === player.userId
        return (
          <li
            key={player.userId}
            className="splendor-player"
            data-highlight={waiting && isSelf}
            data-active-turn={isTurn}
            aria-current={isTurn ? 'true' : undefined}
          >
            <div className="splendor-player-heading" data-splendor-motion={`player:${player.userId}`}>
              <MemberAvatar avatarId={player.avatarId} size={60} previewName={player.displayName} />
              <div className="min-w-0">
                {isSelf ? (
                  <strong className="wrap-anywhere">{player.displayName}</strong>
                ) : (
                  <button type="button" aria-haspopup="dialog" onClick={() => onOpenProfile(player.userId)}
                    className="cursor-pointer border-0 bg-transparent p-0 text-left font-bold wrap-anywhere text-inherit hover:underline">
                    {player.displayName}
                  </button>
                )}
                {player.isIdle && <span className="ml-1"><IdleIndicator label={translateRoom(language, "memberIdle")} /></span>}
                {player.userId === hostId && <span className="splendor-host">{translateRoom(language, "hostBadge")}</span>}
                {isTurn && (
                  <span className="splendor-turn-badge" data-splendor-motion={`turn:${player.userId}`}>
                    {isSelf ? splendorText[language].yourTurn : roomLabels.currentTurn}
                  </span>
                )}
                {!player.isConnected ? (
                  <div className="splendor-player-ready" data-ready={false}>{labels.reconnecting}</div>
                ) : waiting && player.userId !== hostId && (
                  <div className="splendor-player-ready" data-ready={player.isReady}>
                    {translateRoom(language, player.isReady ? "readyBadge" : "notReadyBadge")}
                  </div>
                )}
              </div>
            </div>
            {state && (
              <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <PrestigeBadge label={roomLabels.prestige} points={state.prestigePoints} />
                <GemTotal tokens={state.tokens} language={language} summary />
              </div>
            )}
            <GemInventory state={state} />
            <PlayerCardSection
              motionKey={`developments:${player.userId}`}
              label={roomLabels.developments}
              count={state?.purchasedCards.length ?? 0}
              emptyText={roomLabels.emptyCards}
            >
              {state?.purchasedCards.length ? (
                <DevelopmentStacks cards={state.purchasedCards} playerName={player.displayName} language={language} />
              ) : null}
            </PlayerCardSection>
            {state?.claimedNobles.length ? (
              <details className="splendor-player-details">
                <summary data-splendor-motion={`nobles:${player.userId}`}><Trophy size={14} aria-hidden="true" />{splendorText[language].claimedNobles} ({state.claimedNobles.length})</summary>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {state.claimedNobles.map((noble) => <NoblePiece key={noble.id} noble={noble} language={language} className="w-9 rounded-md" />)}
                </div>
              </details>
            ) : null}
            <PlayerCardSection
              motionKey={`reservations:${player.userId}`}
              label={roomLabels.reserved}
              count={state?.reservedCount ?? 0}
              emptyText={roomLabels.emptyReservations}
            >
              {state?.reservations?.length ? <PublicReservations reservations={state.reservations} language={language} /> : null}
            </PlayerCardSection>
          </li>
        )
      })}
    </ul>
  )
}

function PlayerCardSection({ label, count, emptyText, children, motionKey }: {
  label: string
  count: number
  emptyText: string
  children: ReactNode
  motionKey: string
}) {
  return (
    <details className="splendor-player-details">
      <summary data-splendor-motion={motionKey}><Layers size={14} aria-hidden="true" />{label} ({count})</summary>
      {children ?? <p>{emptyText}</p>}
    </details>
  )
}

function GemTotal({ tokens, language, summary = false }: {
  tokens: PlayerState['tokens']
  language: Language
  summary?: boolean
}) {
  const count = Object.values(tokens).reduce((total, quantity) => total + quantity, 0)
  const labels = splendorRoomText[language]
  const label = labels.tokenTotal(count, SPLENDOR_TOKEN_LIMIT)
  const countColor = count > SPLENDOR_TOKEN_LIMIT ? 'text-danger-red' : 'text-ink'
  const style = summary ? 'whitespace-nowrap text-xs font-normal text-[var(--room-muted)]' : `font-semibold ${countColor}`
  return (
    <span title={label} className={`tabular-nums ${style}`}>
      <span aria-hidden="true">{summary && `${labels.gemLabel} `}{count}/{SPLENDOR_TOKEN_LIMIT}</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

function GemInventory({ state, personal = false }: { state?: PlayerState; personal?: boolean }) {
  const { language } = useSplendorPlay()
  const labels = splendorRoomText[language]
  const names = splendorText[language].gems
  return (
    <ul className="splendor-inventory" aria-label={labels.ownedGems}>
      {SPLENDOR_GEMS.map((gem) => {
        const bonus = gem === 'gold' ? 0 : state?.bonuses[gem] ?? 0
        return (
          <li key={gem}>
            <Gem gem={gem} alt={names[gem]}
              motionKey={state ? `${personal ? 'owned-gem' : 'player-gem'}:${state.userId}:${gem}` : undefined} />
            {state && (
              <span className="splendor-inventory-count inline-flex items-baseline gap-0.5">
                {state.tokens[gem]}
                {bonus > 0 && (
                  <span title={labels.bonusCount(bonus)} className="text-xs text-positive">
                    <span aria-hidden="true">(+{bonus})</span>
                    <span className="sr-only"> {labels.bonusCount(bonus)}</span>
                  </span>
                )}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function PublicReservations({ reservations, language }: { reservations: SplendorPublicReservation[]; language: Language }) {
  const text = splendorText[language]
  const labels = splendorRoomText[language]
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {reservations.map(({ card, tier }, index) =>
        card ? <DevelopmentPiece key={card.id} card={card} language={language} className="w-12" /> : (
          <AssetDetails language={language} key={index} label={`${text.level(tier)} · ${labels.blindReservation}`}>
            <Card tier={tier} alt="" className="w-12" />
          </AssetDetails>
        ),
      )}
    </div>
  )
}

export function SplendorPlayerArea({ player, game, onOpenCard }: {
  player: Player
  game: SplendorGameState | null
  onOpenCard?: (target: CardActionTarget) => void
}) {
  const { language } = useSplendorPlay()
  const labels = splendorRoomText[language]
  const state = game?.players.find(({ userId }) => userId === player.userId)
  const reservedCards = game?.you?.reservedCards ?? []
  const affordable = new Set(game?.phase === 'finished' ? [] : game?.you?.affordableReservedCardIds)
  return (
    <section className="splendor-personal">
      <header className="splendor-personal-heading">
        <div className="flex min-w-0 items-center gap-2">
          <MemberAvatar avatarId={player.avatarId} size={52} previewName={player.displayName} />
          <h2 className="min-w-0 wrap-anywhere">{labels.personalArea(player.displayName)}</h2>
        </div>
        <PrestigeBadge label={labels.prestige} points={state?.prestigePoints ?? 0} />
      </header>
      <div className="splendor-personal-grid">
        <section>
          <h3>{labels.reserved} ({reservedCards.length}/3)</h3>
          <div className="splendor-reserved">
            {[0, 1, 2].map((slot) => {
              const card = reservedCards[slot]
              return card
                ? (
                  <DevelopmentPiece
                    key={card.id}
                    card={card}
                    language={language}
                    className="splendor-market-card"
                    motionKey={`owned-reservation:${player.userId}:${card.id}`}
                    hiddenReservation={card.hidden}
                    affordable={affordable.has(card.id)}
                    onActivate={onOpenCard ? () => onOpenCard({ source: 'reserved', cardId: card.id }) : undefined}
                  />
                )
                : <span aria-hidden="true" className="splendor-placeholder" key={slot} />
            })}
          </div>
        </section>
        <section>
          <h3>{labels.developments} ({state?.purchasedCards.length ?? 0})</h3>
          {state?.purchasedCards.length
            ? <DevelopmentStacks cards={state.purchasedCards} playerName={player.displayName} language={language} large motionOwnerId={player.userId} />
            : <div className="splendor-empty"><Layers size={24} aria-hidden="true" />{labels.emptyCards}</div>}
        </section>
        <div>
          <section className="splendor-personal-gems">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {labels.ownedGems}
              {state && <GemTotal tokens={state.tokens} language={language} />}
            </h3>
            <GemInventory state={state} personal />
          </section>
          <section className="mt-2.5 border-t border-line pt-2">
            <h3>{labels.visitedNobles} ({state?.claimedNobles.length ?? 0})</h3>
            {state?.claimedNobles.length ? (
              <div className="flex flex-wrap gap-1.5">
                {state.claimedNobles.map((noble) => (
                  <NoblePiece key={noble.id} noble={noble} language={language} className="w-12 rounded-md"
                    motionKey={`owned-noble:${player.userId}:${noble.id}`} />
                ))}
              </div>
            ) : <p className="m-0 text-xs text-muted">{labels.emptyVisitedNobles}</p>}
          </section>
        </div>
      </div>
    </section>
  )
}
