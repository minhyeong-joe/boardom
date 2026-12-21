import { Trophy } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import type { SplendorGameEnded, SplendorGameStanding, SplendorHistoryEntry } from '../../../../../shared/splendor-game.mjs'
import { GameRoomDockCloseButton, GameRoomDockPinButton } from '../../../components/GameRoomDock'
import { ModalDialog } from '../../../components/ModalDialog'
import { ResultCloseButton } from '../../../components/ResultCloseButton'
import type { GameRoomDockPin } from '../../../components/useGameRoomDock'
import type { Language } from '../../../i18n/translations'
import { ACHIEVEMENT_RESULT_TOASTER_ID } from '../../../realtime/achievementResult'
import { splendorLobbyText, splendorReviewText, splendorRoomText, splendorText } from '../i18n'
import SplendorStandings from '../SplendorStandings'
import { AssetDetails } from './AssetDetails'
import { Card } from './Card'
import { DevelopmentPiece, GemAmounts, NoblePiece } from './GamePieces'

export type SplendorEnding = {
  reason: 'finished' | SplendorGameEnded['reason']
  standings?: SplendorGameStanding[]
  exitTo?: string
}

export type SplendorRoomReview = {
  roomId: string
  matchId: string
  revision: number
  firstPlayerId?: string
  playerNames: Record<string, string>
  history: SplendorHistoryEntry[]
  ending?: SplendorEnding
}

function endingMessage(reason: SplendorEnding['reason'], language: Language) {
  const labels = splendorReviewText[language]
  if (reason === 'session_expired') return labels.sessionExpired
  if (reason === 'player_left') return labels.interrupted
  if (reason === 'ended_early') return labels.discarded
}

function HistoryAction({ entry, playerName, language }: {
  entry: SplendorHistoryEntry
  playerName: string
  language: Language
}) {
  const labels = splendorReviewText[language]
  const text = splendorText[language]
  let action: string | undefined
  let artwork: ReactNode
  let tokens: Parameters<typeof GemAmounts>[0]['amounts'] | undefined
  let prestige = 0
  switch (entry.type) {
    case 'take-tokens':
    case 'return-tokens':
      action = entry.type === 'take-tokens' ? labels.taken : labels.returned
      tokens = entry.tokens
      break
    case 'reserve-card':
      if (entry.source === 'deck') {
        action = labels.reservedDeck(playerName)
        artwork = (
          <AssetDetails language={language} label={text.level(entry.tier)}>
            <Card tier={entry.tier} alt="" className="w-10" />
          </AssetDetails>
        )
      } else {
        action = labels.reservedMarket(playerName)
        artwork = <DevelopmentPiece card={entry.card} language={language} className="w-10" />
      }
      tokens = { gold: entry.gold }
      break
    case 'purchase-card': {
      const paid = Object.values(entry.payment).some((count) => count > 0)
      action = (entry.source === 'reserved' ? labels.boughtReserved : labels.boughtMarket)(playerName, paid)
      artwork = <DevelopmentPiece card={entry.card} language={language} className="w-10" />
      tokens = paid ? entry.payment : undefined
      prestige = entry.card.prestigePoints
      break
    }
    case 'pass':
      action = labels.passed
      break
    case 'timeout':
      action = labels.timedOut
      break
    case 'choose-noble':
      break
  }
  return (
    <li className="grid gap-2">
      {action && (
        <div className="flex items-center gap-2">
          {artwork}
          <div className="grid min-w-0 justify-items-start gap-1">
            <span className="wrap-anywhere">{action}</span>
            {tokens && Object.values(tokens).some((count) => count > 0) && <GemAmounts amounts={tokens} language={language} compact />}
            {prestige > 0 && <span className="font-semibold text-warning">{labels.prestigeEarned(prestige)}</span>}
          </div>
        </div>
      )}
      {entry.claimedNoble && (
        <div className="flex items-center gap-2">
          <NoblePiece noble={entry.claimedNoble} language={language} className="w-10 rounded-md" />
          <div className="grid min-w-0 gap-0.5">
            <span className="wrap-anywhere">{labels.nobleVisited(playerName, text.nobleNames[entry.claimedNoble.id])}</span>
            <span className="font-semibold text-warning">{labels.prestigeEarned(entry.claimedNoble.prestigePoints)}</span>
          </div>
        </div>
      )}
    </li>
  )
}

export function SplendorRoomHistory({ id, review, playerNames, language, pin, onClose, onViewResults }: {
  id: string
  review?: SplendorRoomReview
  playerNames: Record<string, string>
  language: Language
  pin: GameRoomDockPin
  onClose: () => void
  onViewResults: () => void
}) {
  const labels = splendorRoomText[language]
  const reviewLabels = splendorReviewText[language]
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  useLayoutEffect(() => {
    const scroller = viewport.current
    const entries = content.current
    if (!scroller || !entries) return

    following.current = true
    const followLatest = () => {
      if (following.current) scroller.scrollTop = scroller.scrollHeight
    }
    followLatest()
    const observer = new ResizeObserver(followLatest)
    observer.observe(scroller)
    observer.observe(entries)
    return () => observer.disconnect()
  }, [review?.matchId])

  const rounds = new Map<number, Map<number, SplendorHistoryEntry[]>>()
  for (const entry of review?.history ?? []) {
    let turns = rounds.get(entry.round)
    if (!turns) {
      turns = new Map()
      rounds.set(entry.round, turns)
    }
    const turn = turns.get(entry.turnNumber)
    if (turn) turn.push(entry)
    else turns.set(entry.turnNumber, [entry])
  }
  const playerName = (userId: string) => review?.playerNames[userId] ?? playerNames[userId] ?? reviewLabels.unknownPlayer
  const ending = review?.ending && endingMessage(review.ending.reason, language)

  return (
    <section id={id} aria-labelledby={`${id}-title`}
      className="game-room-dock-panel absolute right-0 bottom-full mb-2 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-line bg-canvas shadow-2xl">
      <header className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1">
        <h2 className="m-0 text-sm font-semibold" id={`${id}-title`}>{labels.history}</h2>
        <div className="flex items-center gap-1">
          <GameRoomDockPinButton language={language} pin={pin} compact />
          <GameRoomDockCloseButton label={splendorLobbyText[language].close} onClose={onClose} compact />
        </div>
      </header>
      {(ending || review?.ending?.standings) && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          {ending && <p className="m-0 text-sm text-muted">{ending}</p>}
          {review?.ending?.standings && (
            <button type="button" className="secondary-button inline-flex items-center gap-1.5" aria-haspopup="dialog" onClick={onViewResults}>
              <Trophy size={15} aria-hidden="true" />{reviewLabels.viewResults}
            </button>
          )}
        </div>
      )}
      <div ref={viewport} className="min-h-0 overflow-y-auto overscroll-contain"
        onScroll={({ currentTarget }) => {
          following.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 16
        }}>
        <div ref={content} className="px-3 py-2">
          {review?.firstPlayerId ? (
            <p className={`m-0 text-sm text-muted ${rounds.size ? 'mb-2 border-b border-line pb-2' : ''}`}>{labels.started(playerName(review.firstPlayerId))}</p>
          ) : rounds.size === 0 && !ending && <p className="m-0 text-sm text-muted">{labels.noHistory}</p>}
          {rounds.size > 0 && (
            <ol className="m-0 grid list-none divide-y divide-line p-0">
              {[...rounds].map(([round, turns]) => (
                <li key={round} className="py-2 first:pt-0">
                  <h3 className="m-0 mb-2 text-sm font-semibold">{labels.round(round)}</h3>
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {[...turns].map(([turnNumber, entries]) => (
                      <li key={turnNumber}>
                        <h4 className="m-0 mb-1 wrap-anywhere text-sm font-semibold">{playerName(entries[0].userId)}</h4>
                        <ul className="m-0 grid list-none gap-1.5 p-0 text-sm text-muted">
                          {entries.map((entry) => (
                            <HistoryAction key={entry.revision} entry={entry} playerName={playerName(entry.userId)} language={language} />
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}

export function SplendorResultsDialog({ ending, language, onClose }: {
  ending: SplendorEnding
  language: Language
  onClose: () => void
}) {
  const titleId = useId()
  const message = endingMessage(ending.reason, language)
  if (!ending.standings) return null

  return (
    <ModalDialog preserveChatFocus titleId={titleId} onClose={onClose} initialFocus="[data-results-title]"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60">
      <div className={ACHIEVEMENT_RESULT_TOASTER_ID}>
        <Toaster id={ACHIEVEMENT_RESULT_TOASTER_ID} position="top-left" richColors
          theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'} />
      </div>
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <h2 id={titleId} tabIndex={-1} data-results-title className="m-0 flex items-center gap-2 text-lg font-bold">
          <Trophy size={20} aria-hidden="true" className="text-warning" />{splendorReviewText[language].results}
        </h2>
        <ResultCloseButton label={splendorLobbyText[language].close} onClose={onClose} />
      </header>
      <div className="px-4 py-3 sm:px-6">
        {message && <p className="m-0 mb-3 text-sm text-muted">{message}</p>}
        <SplendorStandings players={ending.standings} language={language} />
      </div>
      <footer className="flex justify-end border-t border-line px-4 py-3 sm:px-6">
        <button type="button" className="secondary-button" onClick={onClose}>{splendorLobbyText[language].close}</button>
      </footer>
    </ModalDialog>
  )
}
