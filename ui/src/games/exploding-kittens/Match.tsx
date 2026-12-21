import { GalleryHorizontal, Hourglass, Layers, Medal, Trophy } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type {
  ExplodingKittensAction as Action, ExplodingKittensChoice as Choice,
  ExplodingKittensGameState as Game, NamedCat,
} from '../../../../shared/exploding-kittens-game.mjs'
import type { Language } from '../../i18n/translations'
import { translateRoom } from '../../i18n/roomText'
import { GamePieceDetailsDialog } from '../../components/GamePieceDetailsDialog'
import { GameTimer, type GameTimerSound } from '../../components/GameTimer'
import { MemberAvatar } from '../../components/MemberAvatar'
import { CardMotionLayer } from './CardMotionLayer'
import { CardFace, ChoiceArea, DiscardPicker, FutureOrder, InspectableCard, NamedCardPicker, PlayerSeat, ReinsertKitten } from './GamePieces'
import { cardFace, cats, type Card, type CardKind } from './cards'
import { cardText, eventDetails, guideText, matchProgress, matchText, playName } from './i18n'
import { AttackStack, ReactionSequence } from './PlaySequence'
import { useCardMotion } from './useCardMotion'
import { useMatchEvents } from './useMatchEvents'

type Selection = { kind: 'single'; card: Card; needsTarget: boolean } |
  { kind: 'pair' | 'triple' | 'retrieve'; needsTarget: boolean; needsFeral: boolean }
type Draft = { ids: string[]; picking?: boolean; target?: string; wanted?: CardKind; feralAs?: NamedCat }
const emptyDraft: Draft = { ids: [] }
const tableSeats = [[3, 1], [4, 1], [5, 2], [5, 3], [4, 4], [3, 4], [2, 4], [1, 3], [1, 2], [2, 1]]

function choosePlay(cards: Card[], choice: Extract<Choice, { type: 'turn' }>): Selection | undefined {
  if (cards.length === 1 && choice.playableCardIds.includes(cards[0].id)) {
    return { kind: 'single', card: cards[0], needsTarget: cards[0].kind === 'favor' || cards[0].kind === 'targeted' }
  }
  const named = cards.filter(card => card.kind !== 'feral')
  if (named.some(card => !cats.some(cat => cat === card.kind))) return
  const unique = new Set(named.map(card => card.kind)).size
  if ((cards.length === 2 || cards.length === 3) && unique <= 1) {
    return { kind: cards.length === 2 ? 'pair' : 'triple', needsTarget: true, needsFeral: unique === 0 }
  }
  if (cards.length === 5 && unique === named.length && unique >= 4) {
    return { kind: 'retrieve', needsTarget: false, needsFeral: false }
  }
}

function handGroups(cards: Card[], stacked: boolean, drawnCardId?: string) {
  if (!stacked) return cards.map(card => [card])
  const groups = new Map<CardKind, Card[]>()
  for (const card of cards) {
    if (card.id === drawnCardId) continue
    const group = groups.get(card.kind)
    if (group) group.push(card)
    else groups.set(card.kind, [card])
  }
  const drawnCard = cards.find(card => card.id === drawnCardId)
  return drawnCard ? [...groups.values(), [drawnCard]] : [...groups.values()]
}

export function KittensMatch({ game, language, userId, spectator, disabled: connectionDisabled, stream, sound, timerSound, onAction: sendAction, onWatch }: {
  game: Game; language: Language; userId: string; spectator: boolean; disabled: boolean; stream?: string; sound: boolean
  timerSound?: GameTimerSound
  onAction: (action: Action) => void; onWatch: (userId: string | null) => void
}) {
  const text = matchText[language]
  const names = cardText[language]
  const [draftState, setDraft] = useState<{ id: number; draft: Draft }>()
  const [stacked, setStacked] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  const { batch, transferBatch, handReveal, discardReady, finishBatch, drawnCardId } =
    useMatchEvents(game, spectator ? undefined : userId, stream, sound)
  const disabled = connectionDisabled || Boolean(handReveal)
  const arrivingCardId = handReveal?.to === 'hand' ? handReveal.card?.id : undefined
  const highlightedCard = spectator ? undefined : drawnCardId
  const topCard = game.discard[0]
  const topDiscard = useMemo(() => topCard && cardFace(topCard), [topCard])
  const { flights, displayedDiscard, landDiscard } = useCardMotion(board, batch, finishBatch, sound, { top: topDiscard, ready: discardReady })
  const { flights: transfers } = useCardMotion(board, transferBatch, finishBatch, sound)
  const move = flights?.[0]?.step
  const transfer = transfers?.[0]?.step
  const announcement = move?.cue === 'retrieve' ? text.cardRetrieved(names.cards[move.card.kind], move.playerName) : undefined
  const transferAnnouncement = transfer?.cue === 'transfer' ? text.cardTaken(names.cards[transfer.card.kind], transfer.playerName)
    : transfer?.cue === 'receive' ? text.cardReceived(names.cards[transfer.card.kind], transfer.playerName)
    : undefined
  const draft = draftState?.id === game.decisionId ? draftState.draft : emptyDraft
  const update = (next: Draft) => setDraft({ id: game.decisionId, draft: next })
  const watch = spectator ? game.watching : null
  const hand = (spectator ? watch?.hand ?? [] : game.hand).filter(card => card.id !== arrivingCardId).map(cardFace)
  const choice = spectator ? watch?.choice : game.choice
  const turn = !spectator && choice?.type === 'turn' ? choice : undefined
  const reaction = choice?.type === 'reaction' ? choice : undefined
  const selected = hand.filter(card => draft.ids.includes(card.id))
  const play = turn ? choosePlay(selected, turn) : undefined
  const declaredTarget = game.reaction?.attack?.targetId ?? game.reaction?.play.targetId
  const me = game.seats.find(seat => seat.userId === userId)
  const watchedSeat = game.seats.find(seat => seat.userId === watch?.userId)
  const oldPrivate = game.privateEvents.at(-1)
  const insertion = oldPrivate && 'position' in oldPrivate && game.history.at(-1)?.id === oldPrivate.eventId ? oldPrivate.position : undefined
  const latest = game.history.findLast(event => event.type !== 'turn' && event.type !== 'deal')
  const opponents = play?.needsTarget ? turn?.opponentIds ?? [] : []
  const validTargets = play?.kind === 'single' && play.card.kind === 'targeted' ? [userId, ...opponents] : opponents
  const playLabel = play?.kind === 'single' ? names.cards[play.card.kind] : play ? text[play.kind] : text.play

  function onAction(action: Action) {
    if (!disabled) sendAction(action)
  }

  function submit(selection: Selection) {
    if (selection.kind === 'single') onAction({ type: 'play-card', cardId: selection.card.id, targetId: draft.target })
    else onAction({
      type: 'play-combo', combo: selection.kind, cardIds: selected.map(card => card.id),
      targetId: draft.target, feralAs: draft.feralAs, wanted: draft.wanted === 'kitten' ? undefined : draft.wanted,
    })
  }

  function pickCard(cards: Card[]) {
    const next = cards.find(card => !draft.ids.includes(card.id))
    update({ ids: next ? [...draft.ids, next.id] : draft.ids.filter(id => !cards.some(card => card.id === id)) })
  }

  return <div ref={board} className="grid gap-4">
    <CardMotionLayer flights={flights} announcement={announcement} onDiscardLanded={landDiscard} />
    <CardMotionLayer flights={transfers} announcement={transferAnnouncement} />
    <section aria-label={text.table} className="ek-table ek-match-table">
      {game.seats.map((seat, index) => {
        const [column, row] = tableSeats[Math.round(index * tableSeats.length / game.seats.length)]
        const exploded = seat.placement?.reason === 'exploded'
        const selectable = !disabled && !seat.placement && (spectator || (draft.picking && validTargets.includes(seat.userId)))
        return <div className="ek-match-seat" key={seat.userId} data-exploded={exploded || undefined}
          style={{ gridColumn: column, gridRow: row }}>
          <PlayerSeat name={seat.displayName} avatar={seat.avatarId ?? 'avatar_1'} seat={index} text={names} count={seat.handCount}
            active={seat.userId === game.activePlayerId}
            selected={seat.userId === (spectator ? watch?.userId : draft.target)}
            targeted={seat.userId === declaredTarget}
            pending={game.reaction?.pendingUserIds.includes(seat.userId) ? text.nopePending : undefined}
            detail={exploded ? text.exploded : seat.placement?.reason === 'forfeit' ? text.forfeit
              : seat.isBot ? `${text.bot} · ${names.cardCount(seat.handCount)}` : !seat.isConnected ? translateRoom(language, 'memberIdle') : undefined}
            onSelect={selectable ? () => spectator ? onWatch(seat.userId === watch?.userId ? null : seat.userId)
              : update({ ...draft, target: seat.userId }) : undefined} />
        </div>
      })}
      <div className="ek-center ek-match-center">
        <div className="ek-piles">
          <div className="ek-pile">
            <button type="button" className="ek-stack ek-draw-stack" data-card-location="draw"
              aria-label={text.draw} disabled={disabled || !turn?.canDraw || draft.picking} onClick={() => onAction({ type: 'draw' })}>
              <CardFace />
            </button>
            <strong>{guideText[language].drawPile}</strong><span>{names.cardCount(game.drawCount)}</span>
          </div>
          <div className="ek-pile">
            <div className={`ek-stack${displayedDiscard ? '' : ' ek-empty'}`} data-card-location="discard">
              {displayedDiscard ? <InspectableCard card={displayedDiscard} text={names} faceOnly inspectOnMouse={false} /> : text.empty}
            </div>
            <strong>{text.discard}</strong><span>{names.cardCount(game.discard.length)}</span>
          </div>
        </div>
        <span className="ek-reveal-anchor" data-card-location="reveal" aria-hidden="true" />
      </div>
    </section>
    <div className="rounded-lg border border-line bg-paper px-3 py-2 text-sm" role="status">
      {insertion ? text.inserted(names.ordinal(insertion)) : latest ? eventDetails(language, game, latest).sentence : matchProgress(language, game)}
    </div>
    <div className="ek-action-panel grid min-w-0 gap-3">
      {game.timer && !game.timer.expired && !handReveal && <GameTimer language={language} timing={game.timer} sound={timerSound} />}
      <AttackStack game={game} language={language} />
      {game.reaction && <ReactionPanel key={game.decisionId} game={game} choice={reaction} hand={hand}
        language={language} spectator={spectator} disabled={disabled} onAction={onAction} />}
      {!spectator && choice && choice.type !== 'turn' && choice.type !== 'reaction' &&
        <fieldset key={game.decisionId} disabled={disabled} className="m-0 min-w-0 border-0 p-0">
          <PrivateChoice game={game} choice={choice} language={language} onAction={onAction} />
        </fieldset>}
      {spectator && choice && 'cards' in choice && choice.type !== 'retrieve' &&
        <ReadCards title={text.phases[choice.type]} cards={choice.cards.map(cardFace)} language={language} />}
      {turn && draft.picking && play && <ChoiceArea title={playLabel}>
        {play.needsTarget && <p>{draft.target ? game.seats.find(seat => seat.userId === draft.target)?.displayName : text.chooseTarget}</p>}
        {play.kind !== 'single' && play.needsFeral && <label className="grid w-fit gap-1">
          {text.chooseCat}
          <select disabled={disabled} value={draft.feralAs ?? ''} onChange={event => update({
            ...draft, feralAs: cats.find(cat => cat === event.target.value),
          })}>
            <option value="">{names.select}</option>
            {cats.map(cat => <option key={cat} value={cat}>{names.cards[cat]}</option>)}
          </select>
        </label>}
        {play.kind === 'triple' && draft.target && <fieldset disabled={disabled} className="min-w-0">
          <NamedCardPicker text={names} selected={draft.wanted} onSelect={wanted => update({ ...draft, wanted })} />
        </fieldset>}
        <div className="ek-row">
          <button type="button" className="primary-button" disabled={disabled || (play.needsTarget && !validTargets.includes(draft.target ?? '')) ||
            (play.kind !== 'single' && play.needsFeral && !draft.feralAs) || (play.kind === 'triple' && !draft.wanted)}
            onClick={() => submit(play)}>{text.play}</button>
          <button type="button" className="secondary-button" onClick={() => update({ ids: draft.ids })}>{translateRoom(language, 'cancel')}</button>
        </div>
      </ChoiceArea>}
      {spectator && !watch && <p className="px-1 text-sm text-muted">{text.watchHint}</p>}
      {((!spectator && me && !me.placement) || (watch && watchedSeat)) && <section className="ek-hand-panel"
        aria-label={watchedSeat ? text.watching(watchedSeat.displayName) : text.hand}>
        <div className="ek-hand-header">
          <h2>{watchedSeat ? text.watching(watchedSeat.displayName) : text.hand} <span>· {names.cardCount(hand.length)}</span></h2>
          <button type="button" className="ek-icon" aria-pressed={stacked} aria-label={text.stack}
            title={stacked ? text.expand : text.stack} onClick={() => setStacked(!stacked)}>
            {stacked ? <GalleryHorizontal size={19} aria-hidden="true" /> : <Layers size={19} aria-hidden="true" />}
          </button>
        </div>
        {spectator && <p className="text-sm text-muted">{text.readOnly} {choice && text.phases[choice.type]}</p>}
        <div className="ek-hand" data-card-location="hand">
          {handGroups(hand, stacked, highlightedCard).map(group => {
            const card = group[0]
            const drawn = card.id === highlightedCard
            const count = group.filter(item => draft.ids.includes(item.id)).length
            return <InspectableCard key={stacked && !drawn ? card.kind : card.id} card={card} text={names}
              count={group.length} selectedCount={count} selected={count > 0} drawn={drawn}
              onSelect={!disabled && turn && !draft.picking ? () => pickCard(group) : undefined} />
          })}
        </div>
        {turn && !draft.picking && <div className="ek-row">
          <button type="button" className="primary-button" disabled={disabled || !play}
            onClick={() => play && (play.needsTarget || (play.kind !== 'single' && play.needsFeral)
              ? update({ ...draft, picking: true }) : submit(play))}>{playLabel}</button>
          <button type="button" className="secondary-button" disabled={disabled || !turn.canDraw} onClick={() => onAction({ type: 'draw' })}>{text.draw}</button>
          {selected.length > 0 && !play && <span className="text-sm text-muted">{text.invalidCards}</span>}
        </div>}
        {!spectator && !choice && !game.reaction && game.activePlayerId !== userId && <p className="text-sm text-muted">{text.noAction}</p>}
      </section>}
    </div>
  </div>
}

function ReactionPanel({ game, choice, hand, language, spectator, disabled, onAction }: {
  game: Game; choice?: Extract<Choice, { type: 'reaction' }>; hand: Card[]; language: Language
  spectator: boolean; disabled: boolean; onAction: (action: Action) => void
}) {
  const reaction = game.reaction
  if (!reaction) return null
  const text = matchText[language]
  const names = cardText[language]
  const pending = game.seats.filter(seat => reaction.pendingUserIds.includes(seat.userId))
  const canRespond = choice && !choice.passed
  const nopeCards = canRespond ? hand.filter(card => choice.nopeCardIds.includes(card.id)) : []
  const action = reaction.nopeCount % 2 ? names.yup : names.cards.nope
  const lastReply = reaction.responses?.at(-1)
  const against = lastReply ? lastReply.type === 'nope' ? names.cards.nope : names.yup : playName(language, reaction.play)

  return <ChoiceArea title={text.phases.reaction} focus={!spectator && Boolean(canRespond)}>
    <ReactionSequence game={game} language={language} />
    <div className="ek-row text-sm" role="status">
      <Hourglass size={17} aria-hidden="true" />
      {pending.length > 0 ? <><span>{text.waitingFor}</span>
        <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
          {pending.map(seat => <li key={seat.userId} className="rounded-full border border-line bg-surface px-2 py-0.5 font-semibold">
            {seat.displayName}
          </li>)}
        </ul></> : text.resolvingReaction}
    </div>
    {choice?.passed && !spectator && <p className="text-sm text-muted">{text.passed}</p>}
    {canRespond && <>
      {!spectator && <p className="text-sm">{nopeCards.length ? text.playReaction(action, against) : text.noNope}</p>}
      {nopeCards.length > 0 && <div className="ek-hand" aria-label={action}>
        {nopeCards.map(card => <InspectableCard key={card.id} card={card} text={names}
          reaction={spectator ? undefined : action} onSelect={!spectator && !disabled
            ? () => onAction({ type: 'nope', cardId: card.id }) : undefined} />)}
      </div>}
      {!spectator && <button type="button" className="secondary-button w-fit" disabled={disabled}
        onClick={() => onAction({ type: 'pass' })}>{text.pass}</button>}
    </>}
  </ChoiceArea>
}

export function KittensHistory({ game, language }: { game: Game; language: Language }) {
  const names = cardText[language]
  return <ol className="m-0 flex max-h-72 list-none flex-col-reverse gap-2 overflow-y-auto p-3 text-sm">
    {game.history.filter(event => event.type !== 'deal').reverse().map(event => {
      const { actor, sentence, cards } = eventDetails(language, game, event)
      return <li key={event.id} className="flex items-start gap-2 rounded-lg border border-line bg-surface px-2 py-2">
        {actor && <MemberAvatar avatarId={actor.avatarId ?? 'avatar_1'} size={28} previewName={actor.displayName} />}
        <div className="grid min-w-0 gap-1">
          <span className="break-words">{sentence}</span>
          {cards.length > 0 && <div className="ek-history-cards flex flex-wrap gap-1">
            {cards.map(card => <InspectableCard key={card.id} card={cardFace(card)} text={names} faceOnly inspectOnMouse={false} lazy />)}
          </div>}
        </div>
      </li>
    })}
  </ol>
}

function ReadCards({ cards, language, title }: { cards: Card[]; language: Language; title: string }) {
  return <ChoiceArea title={title} focus={false}>
    <div className="ek-hand">{cards.map(card => <InspectableCard key={card.id} card={card} text={cardText[language]} />)}</div>
  </ChoiceArea>
}

function PrivateChoice({ game, choice, language, onAction }: {
  game: Game; choice: Choice; language: Language; onAction: (action: Action) => void
}) {
  const text = matchText[language]
  const names = cardText[language]
  switch (choice.type) {
    case 'peek': return <ChoiceArea title={names.cards.see}>
      <div className="ek-hand">{choice.cards.map(card => <InspectableCard key={card.id} card={cardFace(card)} text={names} />)}</div>
      <button type="button" className="primary-button w-fit" onClick={() => onAction({ type: 'done-peek' })}>{text.done}</button>
    </ChoiceArea>
    case 'reorder': return <FutureOrder cards={choice.cards.map(cardFace)} text={names}
      onConfirm={cards => onAction({ type: 'reorder', cardIds: cards.map(card => card.id) })} />
    case 'retrieve': return <DiscardPicker cards={choice.cards.map(cardFace)} text={names}
      onChoose={cardId => onAction({ type: 'take-discard', cardId })} />
    case 'favor': return <ChoiceArea title={text.choose}>
      <div className="ek-hand">{choice.cards.map(card => <InspectableCard key={card.id} card={cardFace(card)} text={names}
        onSelect={() => onAction({ type: 'give-favor', cardId: card.id })} />)}</div>
    </ChoiceArea>
    case 'insert': return game.revealedKitten && <ReinsertKitten card={cardFace(game.revealedKitten)} count={choice.positions - 1}
      text={names} onChoose={position => onAction({ type: 'insert', position })} />
    default: return null
  }
}

export function KittensResult({ game, language, disabled, onReturn }: {
  game: Game; language: Language; disabled: boolean; onReturn: () => void
}) {
  const text = matchText[language]
  const result = game.result
  if (!result) return null
  const winner = game.seats.find(seat => seat.userId === result.winnerId)
  const unranked = game.seats.length + 1
  const standings = [...game.seats].sort((a, b) => (a.placement?.place ?? unranked) - (b.placement?.place ?? unranked))
  return <GamePieceDetailsDialog preserveChatFocus title={winner ? text.winner(winner.displayName) : text.ended} closeLabel={text.return} onClose={() => {
    if (!disabled) onReturn()
  }}>
    <ol aria-label={text.standings} className="my-3 grid list-none gap-2 p-0">
      {standings.map(seat => {
        const placement = seat.placement
        const won = placement?.reason === 'winner'
        return <li key={seat.userId} className={`grid grid-cols-[3rem_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border px-3 py-2 ${
          won ? 'border-warning-line bg-warning-surface' : 'border-line bg-surface'}`}>
          <span className={placement ? 'grid h-10 w-12 place-content-center justify-items-center rounded-lg bg-paper font-bold tabular-nums' : undefined}>
            {won ? <Trophy size={17} className="text-warning" aria-hidden="true" />
              : placement && placement.place <= 3
                ? <Medal size={15} className={placement.place === 3 ? 'text-[#a96d3e]' : 'text-muted'} aria-hidden="true" />
                : null}
            {placement && <><span aria-hidden="true">{placement.place}</span><span className="sr-only">{text.rank(placement.place)}</span></>}
          </span>
          <MemberAvatar avatarId={seat.avatarId ?? 'avatar_1'} size={40} previewName={seat.displayName} />
          <div className="grid min-w-0">
            <strong className="break-words text-focus-blue">{seat.displayName}</strong>
            {placement && <span className="text-sm text-muted">{placement.reason === 'winner' ? text.winnerBadge : text[placement.reason]}</span>}
          </div>
        </li>
      })}
    </ol>
    <button type="button" className="primary-button" disabled={disabled} onClick={onReturn}>{text.return}</button>
  </GamePieceDetailsDialog>
}
