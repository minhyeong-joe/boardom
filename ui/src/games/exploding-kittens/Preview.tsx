import { ArrowLeft, AudioLines, Layers3, RotateCcw, VolumeX } from 'lucide-react'
import { useEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router'
import { GameTimer } from '../../components/GameTimer'
import { MemberAvatar } from '../../components/MemberAvatar'
import { translations, type Language } from '../../i18n/translations'
import type { Card, CardKind } from './cards'
import { CardMotionLayer } from './CardMotionLayer'
import { useCardMotion } from './useCardMotion'
import { CardFace, ChoiceArea, DiscardPicker, FutureOrder, InspectableCard, NamedCardPicker, PlayerSeat, ReinsertKitten } from './GamePieces'
import { describeNote, previewText } from './i18n'
import { previewReducer, scenarios, selectionAction, setupPreview, type Action, type Scenario } from './previewState'
import './preview.css'

type PreviewProps = { language: Language; playerName?: string }
type TargetPlay = { action: 'pair' | 'triple' | 'attack'; target?: number; wanted?: CardKind }

function groupHand(cards: Card[], stacked: boolean, reacting: boolean): Card[][] {
  const ordered = reacting
    ? [...cards.filter(card => card.kind === 'nope'), ...cards.filter(card => card.kind !== 'nope')]
    : cards
  if (!stacked) return ordered.map(card => [card])
  const groups = new Map<CardKind, Card[]>()
  for (const card of ordered) {
    const group = groups.get(card.kind)
    if (group) group.push(card)
    else groups.set(card.kind, [card])
  }
  return [...groups.values()]
}

export default function ExplodingKittensPreview({ language, playerName }: PreviewProps) {
  const text = previewText[language]
  const [scenario, setScenario] = useState<Scenario>('insert')
  const [playerCount, setPlayerCount] = useState(4)
  const [reset, setReset] = useState(0)
  const [sound, setSound] = useState(true)
  return (
    <div className="ek-preview">
      {playerName && <Link className="game-back-link" to="/catalog"><ArrowLeft size={18} aria-hidden="true" />{translations[language].backToCatalog}</Link>}
      <header className="ek-heading">
        <div>
          <p>{text.preview}</p>
          <h1>{text.title}</h1>
        </div>
        <div className="ek-row">
          <label className="ek-row">{text.players}
            <select value={playerCount} onChange={event => setPlayerCount(Number(event.target.value))}>
              {Array.from({ length: 9 }, (_, index) => index + 2).map(count => <option key={count}>{count}</option>)}
            </select>
          </label>
          <button type="button" className="ek-icon" aria-label={text.sound} title={text.sound} aria-pressed={sound} onClick={() => setSound(!sound)}>
            {sound ? <AudioLines size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" className="secondary-button" onClick={() => setReset(value => value + 1)}>
            <RotateCcw size={16} aria-hidden="true" />{text.restart}
          </button>
        </div>
      </header>
      <PreviewMatch key={`${scenario}-${playerCount}-${reset}`} language={language} playerName={playerName} sound={sound}
        scenario={scenario} playerCount={playerCount} onScenario={setScenario} />
    </div>
  )
}

function PreviewMatch({ language, playerName, sound, scenario, playerCount, onScenario }: PreviewProps & {
  sound: boolean; scenario: Scenario; playerCount: number; onScenario: (scenario: Scenario) => void
}) {
  const text = previewText[language]
  const [state, dispatch] = useReducer(previewReducer, null, () => setupPreview(scenario, playerCount))
  const [selected, setSelected] = useState<string[]>([])
  const [targetPlay, setTargetPlay] = useState<TargetPlay>()
  const [stacked, setStacked] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  const targetHintRef = useRef<HTMLParagraphElement>(null)
  const { phase } = state
  const currentNote = state.history[0]
  const { flight, busy, displayedDiscard } = useCardMotion(boardRef, state.motion, state.discard[0], sound)
  const cue = flight ? flight.step.cue : busy ? state.motion[0]?.cue : undefined
  const statusNote = cue === 'kitten' ? { key: 'kitten' as const, seat: currentNote.seat } : currentNote
  const chosenCards = state.hand.filter(card => selected.includes(card.id))
  const action = selectionAction(chosenCards)
  const mayPlay = phase.type === 'turn' && !busy
  const openingCounterScenario = scenario === 'nope' && state.history.length === 1
  const mayDraw = mayPlay && !targetPlay && !openingCounterScenario && state.deck.length > 0
  const reacting = phase.type === 'reaction' && phase.last === 'opponent' && !busy
  const selectingTarget = !!targetPlay
  const handGroups = groupHand(state.hand, stacked, reacting)

  useEffect(() => {
    if (selectingTarget) targetHintRef.current?.focus({ preventScroll: true })
  }, [selectingTarget])

  useEffect(() => {
    if (busy) return
    if (phase.type === 'draws') {
      const timeout = window.setTimeout(() => dispatch({ type: 'opponent-draw', phase }), 950)
      return () => window.clearTimeout(timeout)
    }
    if (phase.type !== 'reaction') return
    const finish = () => dispatch({ type: 'resolve', reaction: phase, random: Math.random() })
    const expiry = window.setTimeout(finish, Math.max(0, phase.deadline - Date.now()))
    let opponent: number | undefined
    if (phase.last === 'you') {
      opponent = window.setTimeout(() => {
        if (phase.scripted && phase.noCount === 1) {
          dispatch({ type: 'counter', by: 'opponent', reaction: phase, now: Date.now() })
        } else finish()
      }, 1350)
    }
    return () => {
      window.clearTimeout(expiry)
      window.clearTimeout(opponent)
    }
  }, [busy, phase])

  function play(kind: Action, target?: number, wanted?: CardKind) {
    dispatch({ type: 'play', now: Date.now(), play: { action: kind, ids: chosenCards.map(card => card.id), target, wanted } })
    setSelected([])
    setTargetPlay(undefined)
  }

  function startPlay() {
    if (action === 'pair' || action === 'triple' || action === 'attack') setTargetPlay({ action })
    else if (action) play(action)
  }

  function toggle(cards: Card[]) {
    setSelected(ids => {
      const next = cards.find(card => !ids.includes(card.id))
      return next ? [...ids, next.id] : ids.filter(id => !cards.some(card => card.id === id))
    })
  }

  function draw() {
    setSelected([])
    dispatch({ type: 'draw' })
  }

  return (
    <div className="ek-layout">
      <aside className="ek-side">
        <section className="ek-scenarios" aria-label={text.scenario}>
          <label className="ek-scenario-label" htmlFor="ek-scenario">{text.scenario}</label>
          <select id="ek-scenario" value={scenario} onChange={event => onScenario(scenarios[event.target.selectedIndex])}>
            {scenarios.map(mode => <option key={mode} value={mode}>{text.scenarios[mode][0]}</option>)}
          </select>
          <div className="ek-scenario-list">
            {scenarios.map(mode => <button type="button" key={mode} aria-pressed={mode === scenario}
              onClick={() => onScenario(mode)}>{text.scenarios[mode][0]}</button>)}
          </div>
          <p>{text.scenarios[scenario][1]}</p>
        </section>
        <section className="ek-history" aria-label={text.history}>
          <h2>{text.history}</h2>
          <ol>{state.history.slice(0, 12).map((entry, index) => (
            <li key={state.history.length - index}>{describeNote(language, entry)}</li>
          ))}</ol>
        </section>
      </aside>

      <div className="ek-game" ref={boardRef}>
        <CardMotionLayer flight={flight} />
        <section className="ek-table" aria-label={text.title}>
          <div className="ek-opponents">
            {state.seats.map((hand, index) => (
              <PlayerSeat key={index} name={text.names[index]} avatar={`avatar_${index % 5 + 2}`} count={hand.length} text={text} seat={index}
                active={phase.type === 'draws' && phase.seat === index}
                detail={state.eliminated.includes(index) ? text.eliminated : phase.type === 'draws' && phase.seat === index
                  ? (phase.attacked ? text.turnCount(phase.remaining) : text.active) : undefined}
                selected={targetPlay?.target === index}
                onSelect={targetPlay && !state.eliminated.includes(index) ? () => setTargetPlay({ ...targetPlay, target: index }) : undefined} />
            ))}
          </div>
          <div className="ek-center">
            <div className="ek-piles">
              <div className="ek-pile">
                <button className="ek-stack ek-draw-stack" data-card-location="draw" key={`deck-${state.deck.length}`} type="button"
                  aria-label={text.deck} title={text.draw} disabled={!mayDraw} onClick={draw}>
                  {state.deck.length ? <CardFace /> : <span>{text.empty}</span>}
                </button>
                <strong><Layers3 size={16} aria-hidden="true" />{text.deck}</strong>
                <span>{text.cardCount(state.deck.length)}</span>
              </div>
              <div className="ek-pile">
                {displayedDiscard ? <div className="ek-stack" data-card-location="discard" key={displayedDiscard.id}>
                  <InspectableCard card={displayedDiscard} text={text} faceOnly inspectOnMouse={false} />
                </div> : <div className="ek-stack ek-empty" data-card-location="discard">{text.empty}</div>}
                <strong>{text.discard}</strong>
                <span>{text.cardCount(state.discard.length)}</span>
              </div>
            </div>
            <span className="ek-reveal-anchor" data-card-location="reveal" aria-hidden="true" />
            <div className="ek-status" role="status" data-cue={cue ?? (currentNote.key === 'explode' ? 'exploded' : undefined)}>
              <strong>{describeNote(language, statusNote)}</strong>
              {phase.type === 'reaction' && <span>{text.waiting}</span>}
              {phase.type === 'turn' && currentNote.key === 'opponentDraw' && <span>{text.yourTurn}</span>}
            </div>
          </div>
          {phase.type === 'reaction' && !busy && <div className="ek-timer">
            <GameTimer language={language} timing={{ endsAt: phase.deadline, durationMs: 10_000 }} />
          </div>}
        </section>

        {targetPlay && mayPlay && <ChoiceArea title={text.actions[targetPlay.action]} focus={false}>
          <p ref={targetHintRef} tabIndex={-1} className="ek-target-hint">{text.chooseTarget}</p>
          {targetPlay.target !== undefined && <p>{text.target} · <strong>{text.names[targetPlay.target]}</strong></p>}
          {targetPlay.action === 'triple' && targetPlay.target !== undefined &&
            <NamedCardPicker text={text} selected={targetPlay.wanted} onSelect={wanted => setTargetPlay({ ...targetPlay, wanted })} />}
          <div className="ek-row">
            <button className="primary-button" type="button" disabled={targetPlay.target === undefined || (targetPlay.action === 'triple' && !targetPlay.wanted)}
              onClick={() => play(targetPlay.action, targetPlay.target, targetPlay.wanted)}>{text.confirm}</button>
            <button className="secondary-button" type="button" onClick={() => setTargetPlay(undefined)}>{text.cancel}</button>
          </div>
        </ChoiceArea>}

        {phase.type === 'insert' && !busy && <ReinsertKitten text={text} count={state.deck.length} card={phase.kitten}
          onChoose={slot => dispatch({ type: 'insert', slot })} />}
        {phase.type === 'retrieve' && <DiscardPicker text={text} cards={state.discard} onChoose={id => dispatch({ type: 'retrieve', id })} />}
        {phase.type === 'alter' && <FutureOrder text={text} cards={phase.cards} onConfirm={cards => dispatch({ type: 'reorder', cards })} />}

        <section className="ek-hand-panel" aria-label={text.hand}>
          <div className="ek-hand-header">
            <div className="ek-row">
              <MemberAvatar avatarId="avatar_1" size={56} previewName={playerName ?? text.you} />
              <div>
                <h2>{text.hand}</h2>
                <span>{text.cardCount(state.hand.length)}{phase.type === 'draws' && phase.seat === -1 ? ` · ${text.turnCount(phase.remaining)}` : ''}</span>
              </div>
            </div>
            <div className="ek-row">
              <button type="button" className="secondary-button" aria-pressed={stacked} onClick={() => setStacked(!stacked)}>
                <Layers3 size={16} aria-hidden="true" />{stacked ? text.expand : text.stack}
              </button>
              {reacting && <button className="secondary-button" type="button"
                onClick={() => dispatch({ type: 'resolve', reaction: phase, random: Math.random() })}>{text.pass}</button>}
              {mayPlay && !targetPlay && (openingCounterScenario ?
                <button type="button" className="primary-button" onClick={() => dispatch({ type: 'start-reaction', now: Date.now() })}>{text.startAttack}</button> :
                <button type="button" className="secondary-button" disabled={!mayDraw} onClick={draw}>{text.draw}</button>)}
              {mayPlay && !targetPlay && !openingCounterScenario &&
                <button type="button" className="primary-button" disabled={!action} onClick={startPlay}>
                  {action ? text.actions[action] : text.play}
                </button>}
            </div>
          </div>
          {reacting && state.hand.some(card => card.kind === 'nope') && <p>{text.react}</p>}
          <div className="ek-hand" data-card-location="hand" aria-label={text.hand}>
            {handGroups.map(group => {
              const card = group[0]
              const selectedCount = group.filter(item => selected.includes(item.id)).length
              const reaction = reacting && card.kind === 'nope' ? (phase.noCount % 2 ? text.yup : text.counter) : undefined
              return <InspectableCard key={stacked ? card.kind : card.id} card={card} text={text}
                count={group.length} selectedCount={selectedCount} selected={selectedCount > 0} reaction={reaction}
                onSelect={reaction ? () => dispatch({ type: 'counter', by: 'you', reaction: phase, now: Date.now(), cardId: card.id })
                  : mayPlay && !targetPlay ? () => toggle(group) : undefined} />
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
