import { useId } from 'react'
import type { MatchHistoryStats } from '../../../shared/match-history'
import { CODENAMES_GAME_ID } from '../../../shared/codenames-room.mjs'
import { COUP_GAME_ID } from '../../../shared/coup-room.mjs'
import { SECRET_HITLER_GAME_ID } from '../../../shared/secret-hitler-room.mjs'
import { games } from '../data/games'
import { codenamesMatchText } from '../games/codenames/i18n'
import { secretHitlerMatchText } from '../games/secret-hitler/i18n'
import { splendorText } from '../games/splendor/i18n'
import { SPLENDOR_GAME_ID } from '../games/splendor/playContext'
import { VALE_GAME_ID } from '../games/vale-of-eternity/playContext'
import { formatMatchOutcome } from '../i18n/formatMatchOutcome'
import { translations, type Language } from '../i18n/translations'

function HistoryColumns({ title, rows, format }: {
  title: string
  rows: { label: string; count: number }[]
  format: Intl.NumberFormat
}) {
  const titleId = useId()
  const maxCount = Math.max(1, ...rows.map(({ count }) => count))
  return (
    <section className="rounded-xl border border-line bg-paper p-3 [contain:inline-size] sm:p-4" aria-labelledby={titleId}>
      <h2 id={titleId} className="m-0 mb-3 text-sm font-semibold text-ink">{title}</h2>
      <ul className="m-0 grid list-none auto-cols-[minmax(3.75rem,1fr)] grid-flow-col overflow-x-auto p-0 pb-1 focus-visible:outline-2 focus-visible:outline-focus-blue"
        role="list" tabIndex={0} aria-labelledby={titleId}>
        {rows.map(({ label, count }) => (
          <li key={label} className="grid min-w-0 grid-rows-[9rem_auto] gap-y-2 text-center">
            <span className="col-start-1 row-start-2 px-1 text-xs wrap-anywhere text-muted sm:text-sm">{label}</span>
            <span className="col-start-1 row-start-1 flex items-end justify-center border-b border-line pt-6">
              <span className="relative w-3/5 max-w-12 rounded-t-md bg-action-green" style={{ height: `${count / maxCount * 100}%` }}>
                <strong className="absolute bottom-full left-1/2 -translate-x-1/2 pb-1 text-sm whitespace-nowrap tabular-nums">
                  {format.format(count)}
                </strong>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function MatchHistoryOverview({ stats, game, language }: { stats: MatchHistoryStats; game: string; language: Language }) {
  const messages = translations[language]
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  const metrics: { label: string; value?: number | string | null }[] = [{ label: messages.historyGamesPlayed, value: stats.gamesPlayed }]
  if (game === COUP_GAME_ID) metrics.push(
    {
      label: messages.historyAverageBluffs,
      value: `${format.format(stats.averageSuccessfulBluffs ?? 0)} / ${format.format(stats.averageBluffs ?? 0)}`,
    },
    {
      label: messages.historyAverageChallenges,
      value: `${format.format(stats.averageSuccessfulChallenges ?? 0)} / ${format.format(stats.averageChallenges ?? 0)}`,
    },
  )
  if (game === VALE_GAME_ID) metrics.push(
    { label: messages.historyAverageScore, value: stats.averageScore },
    { label: messages.historyMaxScore, value: stats.maxScore },
  )
  if (game === SPLENDOR_GAME_ID) metrics.push(
    { label: splendorText[language].historyAveragePrestige, value: stats.averagePrestige },
    { label: splendorText[language].historyMaxPrestige, value: stats.maxPrestige },
  )
  if (game === CODENAMES_GAME_ID) metrics.push(
    { label: codenamesMatchText[language].winsAsSpymaster, value: stats.winsAsSpymaster ?? 0 },
    { label: codenamesMatchText[language].winsAsOperative, value: stats.winsAsOperative ?? 0 },
  )
  if (game === SECRET_HITLER_GAME_ID) metrics.push(
    { label: secretHitlerMatchText[language].winsAsLiberal, value: stats.winsAsLiberal ?? 0 },
    { label: secretHitlerMatchText[language].winsAsFascist, value: stats.winsAsFascist ?? 0 },
  )
  const topGames = stats.topGames ?? []
  const ranks = stats.ranks ?? []
  const gameInfo = games.find(({ id }) => id === game)
  const rankCount = Math.max(gameInfo?.players.max ?? 0, ...ranks.map(({ rank }) => rank))

  return (
    <>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2.5 sm:gap-3">
        {metrics.map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-line bg-paper p-3 sm:p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="m-0 mt-1 text-2xl font-bold tabular-nums">{typeof value === 'number' ? format.format(value) : value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {!game && topGames.length > 0 && <HistoryColumns title={messages.historyTopGames} format={format}
        rows={topGames.map(({ gameId, gamesPlayed }) => ({
          label: games.find(({ id }) => id === gameId)?.title[language] ?? gameId,
          count: gamesPlayed,
        }))} />}
      {ranks.length > 0 && <HistoryColumns title={messages.historyRanks} format={format}
        rows={Array.from({ length: rankCount }, (_, index) => {
          const rank = index + 1
          return { label: formatMatchOutcome({ rank }, language), count: ranks.find((entry) => entry.rank === rank)?.gamesPlayed ?? 0 }
        })} />}
    </>
  )
}
