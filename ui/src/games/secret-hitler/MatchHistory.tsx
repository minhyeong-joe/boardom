import { ArrowRight, Bot, Flag } from 'lucide-react'
import { Fragment, useLayoutEffect, useRef } from 'react'
import type { SecretHitlerGameView, SecretHitlerHistoryEntry } from '../../../../shared/secret-hitler-game.mjs'
import presidentPlacard from '../../assets/secret-hitler/president.jpg'
import { GameAssetDetails } from '../../components/GameAssetDetails'
import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { pieceImage } from './assets'
import { Ballot } from './GamePieces'
import { eventText, secretHitlerHistoryText, secretHitlerPlayText, secretHitlerText } from './i18n'

type PolicyEvent = Extract<SecretHitlerHistoryEntry, { type: 'policy-deal' | 'policy-handoff' | 'policy' }>
type HistoryRow = { id: number; round: number } & (
  | { kind: 'policies'; steps: PolicyEvent[] }
  | { kind: 'event'; entry: Exclude<SecretHitlerHistoryEntry, PolicyEvent> }
)

function buildRows(history: SecretHitlerHistoryEntry[]) {
  const rows: HistoryRow[] = []
  for (const entry of history) {
    if (entry.type === 'ballot-cast') continue
    if (entry.type === 'policy-deal' || entry.type === 'policy-handoff' || entry.type === 'policy') {
      const last = rows.at(-1)
      if (last?.kind === 'policies' && last.round === entry.round) last.steps.push(entry)
      else rows.push({ kind: 'policies', id: entry.id, round: entry.round, steps: [entry] })
    } else {
      rows.push({ kind: 'event', id: entry.id, round: entry.round, entry })
    }
  }
  return rows
}

const artworkSizes = {
  thumbnail: { width: 18, height: 24, className: 'h-6 w-[18px]' },
  square: { width: 22, height: 22, className: 'size-[22px]' },
  card: { width: 36, height: 50, className: 'sh-history-policy-card' },
} as const

function Artwork({ file, size = 'thumbnail' }: { file: string; size?: keyof typeof artworkSizes }) {
  const { width, height, className } = artworkSizes[size]
  return <img src={pieceImage(file)} alt=""
    width={width} height={height} className={`shrink-0 rounded-xs object-contain ${className}`} />
}

function HistoryName({ name }: { name: string }) {
  return <span className="font-semibold text-warning">{name}</span>
}

function PolicySequence({ steps, language, name }: { steps: PolicyEvent[]; language: Language; name: (id: string) => string }) {
  const labels = secretHitlerHistoryText[language]
  const pieces = secretHitlerText[language]
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {steps.map((entry, index) => {
        if (entry.type === 'policy') return (
          <div key={entry.id} className="inline-flex min-w-0 items-center gap-2">
            {index > 0 && <ArrowRight size={12} className="shrink-0 text-muted" aria-hidden="true" />}
            <div className="grid min-w-0 justify-items-center gap-1 text-center text-xs">
              <span className="font-semibold">{entry.source === 'chaos' ? `${labels.chaos} · ${labels.enacted}` : labels.enacted}</span>
              <GameAssetDetails language={language} label={pieces.role[entry.party]}>
                <Artwork file={`board-policy-${entry.party}`} size="card" />
              </GameAssetDetails>
            </div>
          </div>
        )
        const president = entry.type === 'policy-deal'
        const count = president ? 3 : 2
        return (
          <div key={entry.id} className="inline-flex min-w-0 items-center gap-2">
            {index > 0 && <ArrowRight size={12} className="shrink-0 text-muted" aria-hidden="true" />}
            <div className="grid min-w-0 justify-items-center gap-1 text-center text-xs">
              <span className="wrap-anywhere font-semibold">
                <span className="sr-only">{pieces.office[president ? 'president' : 'chancellor']} · </span>
                <HistoryName name={name(president ? entry.presidentId : entry.chancellorId)} />
              </span>
              <span className="inline-flex gap-0.5" role="img" aria-label={`${pieces.cards(count)} · ${pieces.hidden}`}>
                {Array.from({ length: count }, (_, card) => <Artwork key={card} file="board-policy" size="card" />)}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ElectionGroups({ entry, language, name }: {
  entry: Extract<SecretHitlerHistoryEntry, { type: 'election' }>; language: Language; name: (id: string) => string
}) {
  const text = secretHitlerPlayText[language]
  return (
    <div className="min-w-0">
      <strong>{entry.elected ? text.elected : text.rejected}</strong>
      <ul className="mt-1 grid list-none gap-1 p-0 text-xs">
        {(['ja', 'nein'] as const).map((vote) => {
          const voters = entry.ballots.filter((ballot) => ballot.vote === vote)
          if (!voters.length) return null
          const yes = vote === 'ja'
          return (
            <li key={vote} className={`flex min-w-0 items-center gap-2 rounded px-1.5 py-1 ${yes ? 'bg-positive-surface text-positive' : 'bg-danger-surface text-danger-red'}`}>
              <Ballot vote={yes ? 'yes' : 'no'} language={language} wrapperClassName="sh-history-ballot" />
              <span className="wrap-anywhere">
                {voters.map(({ userId }, index) => <Fragment key={userId}>
                  {index > 0 && ', '}<HistoryName name={name(userId)} />
                </Fragment>)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function EventArtwork({ entry, seats }: Pick<SecretHitlerGameView, 'seats'> & { entry: SecretHitlerHistoryEntry }) {
  if (entry.type === 'nomination' || entry.type === 'candidate') {
    const id = entry.type === 'nomination' ? entry.presidentId : entry.chancellorId
    const seat = seats.find(({ userId }) => userId === id)
    return seat?.isBot ? <Bot size={20} className="shrink-0 text-muted" aria-hidden="true" /> : <MemberAvatar avatarId={seat?.avatarId} size={24} />
  }
  if (entry.type === 'tracker') return <Artwork file="board-tracker" size="square" />
  if (entry.type === 'deck-replenished') return <Artwork file="board-draw" />
  if (entry.type === 'veto-request' || entry.type === 'veto-response') return <Artwork file="board-discard" />
  if (entry.type === 'power-earned' || entry.type === 'power-used') {
    if (entry.power === 'policy-peek') return <Artwork file="board-policy" />
    if (entry.power === 'investigate-loyalty') return <Artwork file="party-membership" />
    if (entry.power === 'execution') return null
    return <img src={presidentPlacard} alt="" width={24} height={10} className="h-2.5 w-6 shrink-0 rounded-xs object-contain" />
  }
  if (entry.type === 'end') {
    if (entry.winner) return <Artwork file={`player-icon-${entry.winner}`} size="square" />
    return <Flag size={16} className="shrink-0 text-muted" aria-hidden="true" />
  }
}

function HistoryEventMessage({ entry, language, name }: { entry: SecretHitlerHistoryEntry; language: Language; name: (id: string) => string }) {
  const text = secretHitlerHistoryText[language]
  const player = (id: string) => <HistoryName name={name(id)} />
  switch (entry.type) {
    case 'nomination': return text.nomination(player(entry.presidentId), entry.special)
    case 'candidate': return text.candidate(player(entry.chancellorId))
    case 'power-earned': return text.powerEarned(player(entry.presidentId), secretHitlerPlayText[language].power[entry.power])
    case 'power-used': {
      const president = player(entry.presidentId)
      if (entry.power === 'policy-peek') return text.powerUsed[entry.power](president)
      if (entry.targetUserId) return text.powerUsed[entry.power](president, player(entry.targetUserId))
      break
    }
    case 'end':
      if (entry.reason === 'hitler-elected') return text.hitlerElected(player(entry.targetUserId))
      if (entry.reason === 'hitler-executed') return text.hitlerExecuted(player(entry.targetUserId))
      break
  }
  return eventText(entry, language, name)
}

export function MatchHistory({ game, language }: { game: SecretHitlerGameView; language: Language }) {
  const text = secretHitlerPlayText[language]
  const pieces = secretHitlerText[language]
  const name = (id: string) => game.seats.find(({ userId }) => userId === id)?.displayName ?? ''
  const scroll = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)
  const rows = buildRows(game.history)

  useLayoutEffect(() => {
    const container = scroll.current
    if (container && followLatest.current) container.scrollTop = container.scrollHeight
  }, [game.history])

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain p-3 text-sm" ref={scroll} onScroll={(event) => {
      const container = event.currentTarget
      followLatest.current = container.scrollHeight - container.scrollTop - container.clientHeight < 40
    }}>
      <ol className="m-0 grid list-none gap-2 p-0">
        {rows.map((row, index) => (
          <li key={row.id}>
            {rows[index - 1]?.round !== row.round && <div className="mb-1 border-b border-line pb-1 text-xs font-bold text-muted">{text.round(row.round)}</div>}
            <div className="rounded-lg border border-line bg-paper p-2">
              {row.kind === 'policies' ? <PolicySequence steps={row.steps} language={language} name={name} />
                : row.entry.type === 'election' ? <ElectionGroups entry={row.entry} language={language} name={name} />
                  : <div className="flex items-center gap-2">
                    <EventArtwork entry={row.entry} seats={game.seats} />
                    <div className="min-w-0 wrap-anywhere font-medium">
                      {row.entry.type === 'end' && row.entry.winner && <div className="font-semibold">{pieces.victory[row.entry.winner]}</div>}
                      <HistoryEventMessage entry={row.entry} language={language} name={name} />
                    </div>
                  </div>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
