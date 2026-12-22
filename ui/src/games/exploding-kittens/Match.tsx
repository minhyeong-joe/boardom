import { GalleryHorizontal, Layers, List, Medal, Trophy } from 'lucide-react'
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
import { CardFace, DiscardPicker, FutureOrder, InspectableCard, NamedCardPicker, PlayerSeat, ReinsertKitten } from './GamePieces'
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
  const [detailDecision, setDetailDecision] = useState<number>()
  const [privateDialog, setPrivateDialog] = useState<{ decisionId: number; open: boolean }>()
  const [stacked, setStacked] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLElement>(null)
  const { batch, transferBatch, handReveal, discardReady, finishBatch, drawnCardId, recentTargetId } =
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
  const draft = draftState && draftState.id === game.decisionId ? draftState.draft : emptyDraft
  const update = (next: Draft) => setDraft({ id: game.decisionId, draft: next })
  const watch = spectator ? game.watching : null
  const hand = (spectator ? watch?.hand ?? [] : game.hand).filter(card => card.id !== arrivingCardId).map(cardFace)
  const choice = spectator ? watch?.choice : game.choice
  const turn = !spectator && choice?.type === 'turn' ? choice : undefined
  const reaction = choice?.type === 'reaction' ? choice : undefined
  const favor = !spectator && choice?.type === 'favor' ? choice : undefined
  const privateChoiceLabel = choice && (choice.type === 'peek' || choice.type === 'reorder' ||
    (!spectator && (choice.type === 'retrieve' || choice.type === 'insert'))) ? text.privateActions[choice.type] : undefined
  const privateDialogOpen = privateDialog?.decisionId === game.decisionId ? privateDialog.open : !spectator
  const setPrivateDialogOpen = (open: boolean) => setPrivateDialog({ decisionId: game.decisionId, open })
  const nopeIds = !spectator && game.reaction && reaction && !reaction.passed ? reaction.nopeCardIds : []
  const giveIds = favor?.cards.map(card => card.id) ?? []
  const selectableIds = favor ? giveIds : nopeIds
  const selected = hand.filter(card => draft.ids.includes(card.id))
  const selectedNope = selected.find(card => nopeIds.includes(card.id))
  const giveCard = selected.find(card => giveIds.includes(card.id))
  const play = turn ? choosePlay(selected, turn) : undefined
  const favorTarget = game.phase === 'favor' ? game.chooserId : undefined
  const transferTarget = game.feedback?.beat === 'transfer'
    ? game.history.findLast(event => event.type === 'transfer')?.targetId : undefined
  const declaredTarget = game.reaction?.attack?.targetId ?? game.reaction?.play.targetId ?? favorTarget ?? transferTarget ?? recentTargetId
  const me = game.seats.find(seat => seat.userId === userId)
  const watchedSeat = game.seats.find(seat => seat.userId === watch?.userId)
  const oldPrivate = game.privateEvents.at(-1)
  const insertion = oldPrivate && 'position' in oldPrivate && game.history.at(-1)?.id === oldPrivate.eventId ? oldPrivate.position : undefined
  const latest = game.history.findLast(event => event.type !== 'turn' && event.type !== 'deal')
  const opponents = play?.needsTarget ? turn?.opponentIds ?? [] : []
  const validTargets = play?.kind === 'single' && play.card.kind === 'targeted' ? [userId, ...opponents] : opponents
  const target = game.seats.find(seat => seat.userId === draft.target && validTargets.includes(seat.userId))
  const playLabel = play?.kind === 'single' ? names.cards[play.card.kind] : play ? text[play.kind] : text.selectValidCards
  const close = translateRoom(language, 'close')
  const cancel = translateRoom(language, 'cancel')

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

  function beginPlay() {
    if (disabled || !play) return
    if (!play.needsTarget) return submit(play)
    update({ ...draft, picking: true })
    table.current?.focus({ preventScroll: true })
    table.current?.scrollIntoView({ block: 'nearest' })
  }

  function selectHand(group: Card[]) {
    if (turn) {
      pickCard(group)
      return
    }
    const card = group.find(item => selectableIds.includes(item.id))
    if (card) update({ ids: draft.ids.includes(card.id) ? [] : [card.id] })
  }

  const status = favor ? text.choose : turn && draft.picking ? text.chooseTarget :
    turn && selected.length > 0 && !play ? text.invalidCards :
    insertion ? text.inserted(names.ordinal(insertion)) : latest ? eventDetails(language, game, latest).sentence : matchProgress(language, game)

  return <div ref={board} className="grid gap-4">
    <CardMotionLayer flights={flights} announcement={announcement} onDiscardLanded={landDiscard} />
    <CardMotionLayer flights={transfers} announcement={transferAnnouncement} />
    <div className="ek-timer-slot">
      {game.timer && !game.timer.expired && !handReveal && <GameTimer language={language} timing={game.timer} sound={timerSound} />}
    </div>
    <section ref={table} tabIndex={-1} aria-label={draft.picking ? text.chooseTarget : text.table} className="ek-table ek-match-table">
      {game.seats.map((seat, index) => {
        const [column, row] = tableSeats[Math.round(index * tableSeats.length / game.seats.length)]
        const exploded = seat.placement?.reason === 'exploded'
        const selectable = !disabled && !seat.placement && (spectator || (draft.picking && validTargets.includes(seat.userId)))
        return <div className="ek-match-seat" key={seat.userId} data-exploded={exploded || undefined}
          style={{ gridColumn: column, gridRow: row }}>
          <PlayerSeat name={seat.displayName} avatar={seat.avatarId ?? 'avatar_1'} seat={index} text={names} count={seat.handCount}
            active={seat.userId === game.activePlayerId}
            selected={seat.userId === (spectator ? watch?.userId : draft.target)}
            targeted={!game.result && !seat.placement && seat.userId === (target?.userId ?? declaredTarget)}
            pending={game.reaction?.pendingUserIds.includes(seat.userId) ? text.nopePending : undefined}
            detail={exploded ? text.exploded : seat.placement?.reason === 'forfeit' ? text.forfeit
              : seat.isBot ? `${text.bot} · ${names.cardCount(seat.handCount)}` : !seat.isConnected ? translateRoom(language, 'memberIdle') : undefined}
            onSelect={selectable ? () => spectator ? onWatch(seat.userId === watch?.userId ? null : seat.userId)
              : update({ ...draft, target: seat.userId, wanted: undefined }) : undefined} />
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
          <ReactionControls game={game} language={language} choice={spectator ? undefined : reaction}
            selectedId={selectedNope?.id} disabled={disabled} onAction={onAction} />
        </div>
        <span className="ek-reveal-anchor" data-card-location="reveal" aria-hidden="true" />
      </div>
      <footer className="ek-match-status rounded-lg px-3 text-sm">
        <div className="min-w-0 max-h-full overflow-y-auto wrap-anywhere" role="status">{status}</div>
        <div className="size-10">
          {(game.reaction || game.attackStack.length > 0) && <button type="button" className="ek-icon" aria-label={text.tableDetails}
            title={text.tableDetails} aria-haspopup="dialog" onClick={() => setDetailDecision(game.decisionId)}>
            <List size={18} aria-hidden="true" />
          </button>}
        </div>
      </footer>
    </section>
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
      <div className="ek-hand-actions">
        {privateChoiceLabel ? <button type="button" className="primary-button" aria-haspopup="dialog"
          disabled={!spectator && disabled} onClick={() => setPrivateDialogOpen(true)}>{privateChoiceLabel}</button>
        : spectator ? <p className="text-sm text-muted">{text.readOnly} {choice && text.phases[choice.type]}</p>
        : favor ? <button type="button" className="primary-button" disabled={disabled || !giveCard}
          onClick={() => giveCard && onAction({ type: 'give-favor', cardId: giveCard.id })}>{text.give}</button>
        : draft.picking ? <button type="button" className="secondary-button" onClick={() => update({ ids: draft.ids })}>{cancel}</button>
        : <button type="button" className="primary-button" disabled={disabled || !turn || !play} onClick={beginPlay}>{playLabel}</button>}
      </div>
      <div className="ek-hand" data-card-location="hand">
        {handGroups(hand, stacked, highlightedCard).map(group => {
          const card = group[0]
          const drawn = card.id === highlightedCard
          const count = group.filter(item => draft.ids.includes(item.id)).length
          const selectable = !disabled && ((turn && !draft.picking) || group.some(item => selectableIds.includes(item.id)))
          return <InspectableCard key={stacked && !drawn ? card.kind : card.id} card={card} text={names}
            count={group.length} selectedCount={count} selected={count > 0} drawn={drawn}
            selectOnTouch={Boolean(favor || nopeIds.length)} onSelect={selectable ? () => selectHand(group) : undefined} />
        })}
      </div>
    </section>}
    {draft.picking && target && play && <GamePieceDetailsDialog size={play.kind === 'triple' ? 'wide' : 'regular'}
      title={play.kind === 'triple' ? text.chooseAgainst(target.displayName)
      : text.confirmTarget(target.displayName)} closeLabel={close} onClose={() => update({ ...draft, target: undefined })}>
      <fieldset disabled={disabled} className="ek-surface grid min-w-0 gap-3">
        {play.kind !== 'single' && play.needsFeral && <label className="grid gap-1">
          {text.chooseCat}
          <select className="rounded-lg border border-line bg-surface p-2" value={draft.feralAs ?? ''} onChange={event => update({
            ...draft, feralAs: cats.find(cat => cat === event.target.value),
          })}>
            <option value="">{names.select}</option>
            {cats.map(cat => <option key={cat} value={cat}>{names.cards[cat]}</option>)}
          </select>
        </label>}
        {play.kind === 'triple' && <NamedCardPicker text={names} selected={draft.wanted} onSelect={wanted => update({ ...draft, wanted })} />}
        <div className="ek-row">
          <button type="button" className="primary-button" disabled={disabled ||
            (play.kind !== 'single' && play.needsFeral && !draft.feralAs) || (play.kind === 'triple' && !draft.wanted)}
            onClick={() => submit(play)}>{playLabel}</button>
          <button type="button" className="secondary-button" onClick={() => update({ ...draft, target: undefined })}>{cancel}</button>
        </div>
      </fieldset>
    </GamePieceDetailsDialog>}
    {choice && privateChoiceLabel && privateDialogOpen && <GamePieceDetailsDialog key={game.decisionId} preserveChatFocus size="wide" title={privateChoiceLabel}
      closeLabel={close} onClose={() => setPrivateDialogOpen(false)}>
      <div className="ek-surface">
        {spectator && 'cards' in choice ? <ReadCards cards={choice.cards.map(cardFace)} language={language} />
          : <fieldset disabled={disabled} className="m-0 min-w-0 border-0 p-0">
            <PrivateChoice game={game} choice={choice} language={language} onAction={onAction} />
          </fieldset>}
      </div>
    </GamePieceDetailsDialog>}
    {detailDecision === game.decisionId && (game.reaction || game.attackStack.length > 0) &&
      <GamePieceDetailsDialog size="wide" title={text.tableDetails} closeLabel={close} onClose={() => setDetailDecision(undefined)}>
        <div className="ek-surface grid gap-2">
          <ReactionSequence game={game} language={language} />
          <AttackStack game={game} language={language} />
        </div>
      </GamePieceDetailsDialog>}
  </div>
}

function ReactionControls({ game, choice, selectedId, language, disabled, onAction }: {
  game: Game; choice?: Extract<Choice, { type: 'reaction' }>; selectedId?: string; language: Language
  disabled: boolean; onAction: (action: Action) => void
}) {
  const reaction = game.reaction
  const text = matchText[language]
  const names = cardText[language]
  const cardId = selectedId ?? choice?.nopeCardIds[0]
  const isYup = Boolean(reaction && reaction.nopeCount % 2)
  const action = isYup ? names.yup : names.cards.nope
  const lastReply = reaction?.responses?.at(-1)
  const against = lastReply ? lastReply.type === 'nope' ? names.cards.nope : names.yup : reaction && playName(language, reaction.play)
  const hint = !reaction ? undefined : choice?.passed ? text.passed :
    choice ? cardId && against ? text.playReaction(action, against) : text.noNope :
    reaction.pendingUserIds.length ? text.phases.reaction : text.resolvingReaction
  return <div className="ek-table-reaction">
    <span className="sr-only" role="status">{hint}</span>
    {reaction && choice && !choice.passed ? <>
      <button type="button" className="primary-button" data-reaction={isYup ? 'yup' : 'nope'} disabled={disabled || !cardId}
        title={hint} onClick={() => cardId && onAction({ type: 'nope', cardId })}>{action} ({choice.nopeCardIds.length})</button>
      <button type="button" className="secondary-button" disabled={disabled}
        onClick={() => onAction({ type: 'pass' })}>{text.pass}</button>
    </> : reaction && <span className="ek-table-reaction-hint" aria-hidden="true">{hint}</span>}
  </div>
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

function ReadCards({ cards, language }: { cards: Card[]; language: Language }) {
  const names = cardText[language]
  return <ol className="ek-future-cards">
    {cards.map((card, index) => <li key={card.id}>
      <strong>{index === 0 ? names.top : index === cards.length - 1 ? names.bottom : '\u00a0'}</strong>
      <InspectableCard card={card} text={names} faceOnly />
      <span>{names.cards[card.kind]}</span>
    </li>)}
  </ol>
}

function PrivateChoice({ game, choice, language, onAction }: {
  game: Game; choice: Choice; language: Language; onAction: (action: Action) => void
}) {
  const text = matchText[language]
  const names = cardText[language]
  switch (choice.type) {
    case 'peek': return <div className="grid gap-2">
      <ReadCards cards={choice.cards.map(cardFace)} language={language} />
      <button type="button" className="primary-button w-fit" onClick={() => onAction({ type: 'done-peek' })}>{text.done}</button>
    </div>
    case 'reorder': return <FutureOrder cards={choice.cards.map(cardFace)} text={names}
      onConfirm={cards => onAction({ type: 'reorder', cardIds: cards.map(card => card.id) })} />
    case 'retrieve': return <DiscardPicker cards={choice.cards.map(cardFace)} text={names}
      onChoose={cardId => onAction({ type: 'take-discard', cardId })} />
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
