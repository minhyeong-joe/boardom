import { useLayoutEffect, useRef } from 'react'
import type { ExplodingKittensGameState as Game } from '../../../../shared/exploding-kittens-game.mjs'
import type { Language } from '../../i18n/translations'
import { CardFace } from './GamePieces'
import { cardFace } from './cards'
import { cardText, matchText, playName } from './i18n'

type Props = { game: Game; language: Language }

export function AttackStack({ game, language }: Props) {
  if (!game.attackStack?.length) return null
  const text = matchText[language]
  const names = cardText[language]
  const target = game.seats.find(seat => seat.userId === game.activePlayerId)?.displayName

  return <section className="ek-attack-stack">
    <div className="ek-sequence-summary" role="status">
      <h2>{text.attacksQueued(game.attackStack.length)}</h2>
      <span>{text.attackTarget} <strong>{target}</strong> · {text.turnsLeft(game.owedTurns)}</span>
    </div>
    <ol className="ek-attack-cards">
      {game.attackStack.map(attack => <li key={attack.id}>
        <CardFace card={cardFace(attack.card)} />
        <div>
          <strong>{names.cards[attack.card.kind]}</strong>
          <span>{game.seats.find(seat => seat.userId === attack.actorId)?.displayName} · {text.turnsLeft(attack.remainingTurns)}</span>
        </div>
      </li>)}
    </ol>
  </section>
}

export function ReactionSequence({ game, language }: Props) {
  const reaction = game.reaction
  const list = useRef<HTMLOListElement>(null)
  const count = reaction?.nopeCount
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [count])

  if (!reaction) return null
  const { play, playId, attack, responses = [], nopeCount } = reaction
  const text = matchText[language]
  const names = cardText[language]
  const nameOf = (userId?: string) => game.seats.find(seat => seat.userId === userId)?.displayName
  const actionName = playName(language, play)
  const target = nameOf(attack?.targetId ?? play.targetId)
  const blocked = nopeCount % 2 === 1

  return <div className="ek-reaction-sequence">
    <ol className="ek-reaction-cards" ref={list}>
      <li key={playId}>
        <div className="ek-sequence-art">
          {play.cards.map(card => <CardFace key={card.id} card={cardFace(card)} />)}
        </div>
        <div>
          <strong>{actionName} · {nameOf(play.actorId)}</strong>
          {target && <span>{text.target} <b>{target}</b> {attack && <>· {text.attackIfResolved(attack.owedTurns)}</>}</span>}
          {play.wanted && <span>{names.request} <b>{names.cards[play.wanted]}</b></span>}
        </div>
      </li>
      {responses.map((step, index) => {
        const previous = responses[index - 1]
        const against = previous ? previous.type === 'nope' ? names.cards.nope : names.yup : actionName
        return <li key={step.id} data-response={step.type}>
          <CardFace card={cardFace(step.card)} />
          <div>
            <strong>{step.type === 'nope' ? names.cards.nope : names.yup} · {nameOf(step.actorId)}</strong>
            <span>{step.type === 'nope' ? text.blocks(against) : text.counters(against)}</span>
          </div>
        </li>
      })}
    </ol>
    <p className="ek-sequence-outcome" data-blocked={blocked} role="status">
      {actionName} · {blocked ? text.playIsBlocked : text.playGoesThrough}
    </p>
  </div>
}
