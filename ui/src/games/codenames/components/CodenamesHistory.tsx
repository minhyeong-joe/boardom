import { Check, HatGlasses, Lightbulb, Trophy } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { CodenamesGameView } from '../../../../../shared/codenames-game.mjs'
import type { Language } from '../../../i18n/translations'
import { codenamesPlayText, codenamesText, codenamesWaitingText } from '../i18n'
import { IdentityCardArt } from './WordCard'

const teamStyle = {
  red: 'border-danger-red/40 bg-danger-red/10 text-danger-red',
  blue: 'border-info-line bg-info-surface text-info',
}

export function CodenamesHistory({ game, language }: { game: CodenamesGameView; language: Language }) {
  const labels = codenamesPlayText[language]
  const { teams, matchFinished } = codenamesWaitingText[language]
  const { identities } = codenamesText[language]
  const tileWord = (id: string) => game.tiles.find((tile) => tile.id === id)?.word ?? id
  const log = useRef<HTMLOListElement>(null)

  useLayoutEffect(() => {
    const list = log.current
    if (list) list.scrollTop = list.scrollHeight
  }, [game.matchId])

  return (
    <ol ref={log} className="m-0 grid min-h-0 max-h-[min(55dvh,24rem)] list-none gap-1.5 overflow-auto overscroll-contain p-3 text-sm">
      {game.history.map((entry, index) => {
        let content: ReactNode
        let style = 'border-line bg-surface text-ink'
        switch (entry.type) {
          case 'turn':
            style = teamStyle[entry.team]
            content = <><HatGlasses size={17} className="shrink-0" aria-hidden="true" />
              <strong>{labels.turn(teams[entry.team])}</strong></>
            break
          case 'clue':
            content = <><Lightbulb size={17} className="shrink-0 text-warning" aria-hidden="true" />
              <span className="sr-only">{labels.clueWord}</span>
              <strong className="wrap-anywhere">{entry.clue.word || labels.noClue}</strong>
              <span className="rounded bg-raised px-1.5 py-0.5 font-bold tabular-nums">{entry.clue.number}</span></>
            break
          case 'vote':
            content = <><Check size={17} className="shrink-0 text-info" aria-hidden="true" />
              {entry.votes.every(({ choice }) => !choice) && <span>{labels.noVotes} · </span>}
              {labels.voteResult(entry.choice.type === 'tile' ? tileWord(entry.choice.tileId) : labels[entry.choice.type])}</>
            break
          case 'reveal':
            style = entry.identity === 'red' || entry.identity === 'blue' ? teamStyle[entry.identity] : style
            content = (
              <>
                <span className="block w-20 shrink-0 overflow-hidden rounded-md">
                  <IdentityCardArt identity={entry.identity} className="aspect-[3/2] object-cover" />
                </span>
                <span className="grid min-w-0 gap-0.5">
                  <strong className="wrap-anywhere text-ink">{tileWord(entry.tileId)}</strong>
                  <span className="text-xs font-semibold">{identities[entry.identity]}</span>
                </span>
              </>
            )
            break
          case 'end':
            style = entry.winner ? teamStyle[entry.winner] : style
            content = <><Trophy size={17} className="shrink-0" aria-hidden="true" />
              <strong>{entry.winner ? labels.winner(teams[entry.winner]) : matchFinished}</strong></>
            break
        }
        return <li key={index} className={`flex min-w-0 items-center gap-2.5 rounded-lg border px-2.5 py-2 ${style}`}>{content}</li>
      })}
    </ol>
  )
}
