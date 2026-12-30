import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, ChevronDown, Dices } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import type { CodenamesStanding, MatchDetail, MatchHistoryResult, MatchRow, SecretHitlerStanding, ValeStanding } from '../../../shared/match-history'
import { CODENAMES_GAME_ID } from '../../../shared/codenames-room.mjs'
import { COUP_GAME_ID } from '../../../shared/coup-room.mjs'
import { EXPLODING_KITTENS_GAME_ID } from '../../../shared/exploding-kittens-room.mjs'
import type { CoupHistoryDetails } from '../../../shared/match-history'
import { RankBadge } from '../components/RankBadge'
import { CoupCoinCount } from '../games/coup/GamePieces'
import { MatchPlayerName } from '../components/MatchPlayerName'
import { CoupResultCards, CoupStatsList } from '../games/coup/CoupStats'
import { SECRET_HITLER_GAME_ID } from '../../../shared/secret-hitler-room.mjs'
import type { SplendorStanding } from '../../../shared/splendor-match'
import { SPLENDOR_MAX_SCORES, type SplendorMaxScore } from '../../../shared/splendor-room.mjs'
import { getMatchDetail, listMatchHistory } from '../api/matchHistoryApi'
import { MatchHistoryOverview } from '../components/MatchHistoryOverview'
import { MemberAvatar } from '../components/MemberAvatar'
import { games } from '../data/games'
import { codenamesMatchOutcome } from '../games/codenames/i18n'
import { secretHitlerMatchText } from '../games/secret-hitler/i18n'
import { splendorRoomText } from '../games/splendor/i18n'
import { SPLENDOR_GAME_ID } from '../games/splendor/playContext'
import { ValeLanguageContext } from '../games/vale-of-eternity/i18n'
import { VALE_GAME_ID } from '../games/vale-of-eternity/playContext'
import { formatMatchOutcome } from '../i18n/formatMatchOutcome'
import { translations, type Language } from '../i18n/translations'

const ValeStandings = lazy(() => import('../games/vale-of-eternity/components/ValeStandings')
  .then(({ ValeStandings }) => ({ default: ValeStandings })))
const SplendorStandings = lazy(() => import('../games/splendor/SplendorStandings'))
const CodenamesStandings = lazy(() => import('../games/codenames/CodenamesStandings'))
const SecretHitlerStandings = lazy(() => import('../games/secret-hitler/SecretHitlerStandings'))

function HistoryError({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="form-error m-0" role="alert">{message}</p>
      <button className="secondary-button" type="button" onClick={onRetry}>{retryLabel}</button>
    </div>
  )
}

function MatchDetails({ matchId, playerId, language }: { matchId: string; playerId?: string; language: Language }) {
  const messages = translations[language]
  const [match, setMatch] = useState<MatchDetail>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void getMatchDetail(matchId, controller.signal, playerId).then((detail) => {
      if (!controller.signal.aborted) setMatch(detail)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [matchId, playerId, attempt])

  const loading = <p className="m-0 text-sm text-muted" role="status">{messages.historyDetailsLoading}</p>
  if (failed) {
    return <HistoryError message={messages.historyDetailsError} retryLabel={messages.retry} onRetry={() => {
      setFailed(false)
      setAttempt((current) => current + 1)
    }} />
  }
  if (!match) return loading
  if (match.gameId === VALE_GAME_ID && match.resultVersion === 1) {
    return (
      <Suspense fallback={loading}>
        <ValeLanguageContext.Provider value={language}>
          <ValeStandings players={match.players as ValeStanding[]} />
        </ValeLanguageContext.Provider>
      </Suspense>
    )
  }
  if (match.gameId === SPLENDOR_GAME_ID && (match.resultVersion === 1 || match.resultVersion === 2)) {
    return (
      <Suspense fallback={loading}>
        <SplendorStandings players={match.players as SplendorStanding[]} language={language} />
      </Suspense>
    )
  }
  if (match.gameId === CODENAMES_GAME_ID && match.resultVersion === 1) {
    return <Suspense fallback={loading}>
      <CodenamesStandings players={match.players as CodenamesStanding[]} language={language} />
    </Suspense>
  }
  if (match.gameId === SECRET_HITLER_GAME_ID && match.resultVersion === 1) {
    return <Suspense fallback={loading}>
      <SecretHitlerStandings players={match.players as SecretHitlerStanding[]} language={language} />
    </Suspense>
  }
  if (match.resultVersion === 1 && (match.gameId === COUP_GAME_ID || match.gameId === EXPLODING_KITTENS_GAME_ID)) {
    const isCoup = match.gameId === COUP_GAME_ID
    return (
      <ol className={`m-0 grid list-none gap-2 p-0 ${isCoup ? 'sm:grid-cols-2' : ''}`}>
        {match.players.map((player, index) => {
          const details = isCoup ? player.details as CoupHistoryDetails : undefined
          return (
            <li key={index} className="grid min-w-0 content-start gap-2 rounded-lg border border-line bg-surface p-3">
              <div className="flex items-center gap-2">
                {player.rank && <RankBadge rank={player.rank} language={language} />}
                <MemberAvatar avatarId={player.avatarId} size={40} previewName={player.displayName} />
                <MatchPlayerName player={player} language={language} className="min-w-0 font-semibold" />
              </div>
              {details?.influence && <div className="flex items-start justify-between gap-2">
                <CoupResultCards influence={details.influence} language={language} />
                {details.coins !== undefined && <CoupCoinCount count={details.coins} language={language} />}
              </div>}
              {details && <CoupStatsList stats={details} language={language} />}
            </li>
          )
        })}
      </ol>
    )
  }
  return <p className="m-0 text-sm text-muted">{messages.historyDetailsUnavailable}</p>
}

function HistoryRow({ match, playerId, language }: { match: MatchRow; playerId?: string; language: Language }) {
  const [open, setOpen] = useState(false)
  const game = games.find(({ id }) => id === match.gameId)
  const art = game?.banner ?? game?.cover
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(match.completedAt))
  const forfeited = match.status === 'forfeited'
  const abandoned = match.status === 'abandoned'
  const isCodenames = match.gameId === CODENAMES_GAME_ID
  const isSecretHitler = match.gameId === SECRET_HITLER_GAME_ID
  const outcome = isCodenames ? codenamesMatchOutcome(match, language, match.endReason)
    : isSecretHitler && !match.status ? secretHitlerMatchText[language][match.rank === 1 ? 'win' : 'loss']
    : formatMatchOutcome(match, language)
  const outcomeTone = forfeited ? 'border-danger-red/50 bg-danger-fill text-white'
    : abandoned ? 'border-line bg-surface text-muted'
    : match.rank === 1 ? 'border-warning-line bg-warning-surface text-warning'
    : 'border-line bg-raised text-ink'

  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className={`group rounded-xl border-l-4 border-y border-r ${
        forfeited ? 'border-danger-red/60 bg-danger-red/8' : abandoned ? 'border-line bg-surface' : 'border-line bg-paper'
      }`}
    >
      <summary className={`grid cursor-pointer list-none grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-xl p-2.5 marker:content-none sm:gap-4 sm:p-3 [&::-webkit-details-marker]:hidden ${
        forfeited ? 'hover:bg-danger-red/10' : 'hover:bg-interactive/50'
      }`}>
        <span className={`flex h-12 w-15 items-center justify-center overflow-hidden rounded-lg bg-surface text-muted sm:h-16 sm:w-28 ${abandoned ? 'opacity-50 grayscale' : ''}`}>
          {art ? <img src={art} alt="" className="h-full w-full object-cover" /> : <Dices size={20} aria-hidden="true" />}
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <strong className={`wrap-anywhere text-sm leading-tight sm:text-base ${abandoned ? 'text-muted' : ''}`}>{game?.title[language] ?? match.gameId}</strong>
            {match.maxScore !== undefined && (
              <span className="rounded-full border border-warning-line/40 bg-warning-surface px-2 py-0.5 text-xs leading-tight font-medium text-warning">
                {splendorRoomText[language].targetPrestige} {match.maxScore}
              </span>
            )}
          </span>
          <time className="text-xs leading-tight text-muted sm:text-sm" dateTime={match.completedAt}>{date}</time>
        </span>
        <span className={`flex min-h-11 min-w-12 items-center justify-center rounded-lg border px-2 font-extrabold tabular-nums sm:min-h-13 sm:min-w-16 sm:px-3 ${outcomeTone} ${
          match.status || isCodenames || isSecretHitler ? 'text-xs sm:text-sm' : 'text-xl sm:text-2xl'
        }`}>{outcome}</span>
        <ChevronDown size={16} aria-hidden="true" className="text-muted motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      {open && (
        <div className="border-t border-line p-3 sm:p-4">
          <MatchDetails matchId={match.id} playerId={playerId} language={language} />
        </div>
      )}
    </details>
  )
}

function HistoryResults({ game, playerId, language, maxScore }: {
  game: string
  playerId?: string
  language: Language
  maxScore?: SplendorMaxScore
}) {
  const messages = translations[language]
  const [history, setHistory] = useState<MatchHistoryResult>()
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void listMatchHistory(game, controller.signal, playerId, maxScore).then((result) => {
      if (!controller.signal.aborted) setHistory(result)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [game, playerId, maxScore, attempt])

  if (failed) {
    return <HistoryError message={messages.historyLoadError} retryLabel={messages.retry} onRetry={() => {
      setFailed(false)
      setAttempt((current) => current + 1)
    }} />
  }
  if (!history) return <p className="m-0 text-sm text-muted" role="status">{messages.historyLoading}</p>
  const emptyMessage = playerId
    ? game ? messages.playerHistoryFilteredEmpty : messages.playerHistoryEmpty
    : game ? messages.historyFilteredEmpty : messages.historyEmpty
  return (
    <div className="flex flex-col gap-4">
      {history.player && (
        <div className="flex items-center gap-3">
          <MemberAvatar avatarId={history.player.avatarId} size={40} />
          <h2 className="m-0 wrap-anywhere text-lg font-semibold">{history.player.displayName}</h2>
        </div>
      )}
      {history.stats && <MatchHistoryOverview stats={history.stats} game={game} language={language} />}
      {history.matches.length
        ? <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {history.matches.map((match) => <li key={match.id}><HistoryRow match={match} playerId={playerId} language={language} /></li>)}
        </ul>
        : <p className="m-0 rounded-xl border border-line bg-paper p-6 text-center text-muted">
          {emptyMessage}
        </p>}
    </div>
  )
}

export default function MatchHistory({ language, roomPath }: { language: Language; roomPath?: string }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const returnToPrevious = state?.returnToPrevious === true && (!roomPath || state.roomPath === roomPath)
  const messages = translations[language]
  const game = games.find(({ id }) => id === params.get('game'))?.id ?? ''
  const playerId = params.get('player') ?? undefined
  const maxScore = game === SPLENDOR_GAME_ID
    ? SPLENDOR_MAX_SCORES.find((score) => String(score) === params.get('maxScore')) : undefined

  function changeGame(nextGame: string) {
    const nextParams = new URLSearchParams(params)
    if (nextGame) nextParams.set('game', nextGame)
    else nextParams.delete('game')
    if (nextGame !== SPLENDOR_GAME_ID) nextParams.delete('maxScore')
    setParams(nextParams, { replace: true, state })
  }

  function changeTarget(target: string) {
    const nextParams = new URLSearchParams(params)
    if (target) nextParams.set('maxScore', target)
    else nextParams.delete('maxScore')
    setParams(nextParams, { replace: true, state })
  }

  return (
    <section className="match-history mx-auto w-full min-w-0 max-w-3xl self-start py-4 sm:px-2 sm:py-8" aria-labelledby="match-history-title">
      {returnToPrevious ? (
        <button type="button" className="game-back-link cursor-pointer" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} aria-hidden="true" />
          {roomPath ? messages.backToRoom : messages.back}
        </button>
      ) : (
        <Link to={roomPath ?? '/catalog'} replace={!!roomPath} className="game-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          {roomPath ? messages.backToRoom : messages.backToCatalog}
        </Link>
      )}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="match-history-title">{messages.matchHistory}</h1>
          <p className="m-0 mt-1 text-sm text-muted">{messages.matchHistoryDescription}</p>
        </div>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <label className="flex w-full flex-col gap-1.5 text-sm font-semibold sm:w-auto">
            {messages.historyGameFilter}
            <select
              value={game}
              className="min-h-10 rounded-lg border border-field-line bg-field px-3 py-1.5 font-normal text-ink sm:min-w-52"
              onChange={(event) => changeGame(event.target.value)}
            >
              <option value="">{messages.historyAllGames}</option>
              {games.map(({ id, title }) => <option value={id} key={id}>{title[language]}</option>)}
            </select>
          </label>
          {game === SPLENDOR_GAME_ID && (
            <label className="flex w-full flex-col gap-1.5 text-sm font-semibold sm:w-auto">
              {splendorRoomText[language].targetPrestige}
              <select
                value={maxScore ?? ''}
                className="min-h-10 rounded-lg border border-field-line bg-field px-3 py-1.5 font-normal text-ink"
                onChange={(event) => changeTarget(event.target.value)}
              >
                <option value="">{messages.historyAllTargets}</option>
                {SPLENDOR_MAX_SCORES.map((score) => <option key={score} value={score}>{score}</option>)}
              </select>
            </label>
          )}
        </div>
      </div>
      <HistoryResults key={`${playerId ?? ''}/${game}/${maxScore ?? ''}`} game={game} playerId={playerId} language={language} maxScore={maxScore} />
    </section>
  )
}
