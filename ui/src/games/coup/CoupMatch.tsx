import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { COUP_ACTIONS } from '../../../../shared/coup-game.mjs'
import type { CoupAuthorizedChoice, CoupChoice, CoupGameState, CoupHistoryEvent, CoupRole, CoupTurnAction } from '../../../../shared/coup-game.mjs'
import { GameTimer } from '../../components/GameTimer'
import { MemberAvatar } from '../../components/MemberAvatar'
import { ModalDialog } from '../../components/ModalDialog'
import type { Language } from '../../i18n/translations'
import { translations } from '../../i18n/translations'
import { CoupActionPanel, type CoupActionPanelState } from './ActionPanel'
import { coupRoleImages } from './assets'
import { CoupCoinCount, CoupInfluenceCard } from './GamePieces'
import { CoupPhasePanel, CoupTable, type CoupBoardTimer } from './GameTable'
import { CoupTransferAnimation } from './CoupTransferAnimation'
import { coupDeclaration, coupHistoryLabel, coupMatchText, coupRoleTerm, coupText } from './i18n'
import type { CoupPlayerView } from './PlayerArea'
import { coupTurnActions, isChallengeInfluenceLoss, type CoupPanelChoice } from './pieces'

const dialogClass = 'm-auto max-h-[90dvh] w-[min(36rem,calc(100%-1.5rem))] overflow-auto rounded-xl border border-line bg-paper p-4 text-ink shadow-2xl backdrop:bg-black/60 sm:p-5'
const keepDialogOpen = () => {}

type TargetedAction = Extract<CoupChoice, { targetId: string }>['action']
type PrivateChoice = Extract<CoupAuthorizedChoice, { slots: number[] } | { keepCount: number }>
type Seat = CoupGameState['seats'][number]

function isTargeted(action: CoupTurnAction): action is TargetedAction {
  return action === 'assassinate' || action === 'coup' || action === 'steal'
}

function playerName(game: CoupGameState, userId: string) {
  return game.seats.find((seat) => seat.userId === userId)?.displayName ?? ''
}

function phaseMessage(game: CoupGameState, language: Language, userId: string): [string, ReactNode] {
  const text = coupMatchText[language]
  const name = (id: string) => playerName(game, id)
  const pending = game.pending
  const claim = pending ? coupDeclaration(language, pending, name) : ''
  const block = pending?.block
  const challenge = pending?.challenge
  const responder = game.responderIds[0] ?? game.turnOwnerId
  switch (game.phase) {
    case 'turn': return [game.turnOwnerId === userId ? text.yourTurn : text.playerTurn(name(game.turnOwnerId)), game.turnOwnerId === userId ? text.declare : '']
    case 'action-challenge': return [text.actionChallenge, claim]
    case 'block': return [text.blockWindow, claim]
    case 'block-challenge': return [text.blockChallenge, block ? <>{claim} {text.blockClaim(name(block.userId), coupRoleTerm(language, block.role))}</> : claim]
    case 'proof': return [text.proof, challenge ? text.proofFor(name(challenge.claimantId), coupRoleTerm(language, challenge.role)) : claim]
    case 'influence-loss': {
      const outcome = game.history.findLast(event => event.turn === game.turn && (event.type === 'proved' || event.type === 'conceded'))
      return [text.loss, outcome ? coupHistoryLabel(language, outcome, name) : <>{claim} {text.lossFor(name(responder))}</>]
    }
    case 'exchange': return [text.exchange, text.exchangeFor(name(game.turnOwnerId))]
    case 'feedback': {
      const event = game.history.find(({ id }) => id === game.feedback?.eventId)
      const title = game.feedback?.kind === 'challenge-result' ? text.proof : text.feedback
      return [title, event ? coupHistoryLabel(language, event, name) : claim]
    }
    case 'finished': return [game.result?.winnerId ? text.won(name(game.result.winnerId)) : text.aborted, '']
  }
}

export function CoupMatch({ game, userId, language, disabled, showPrivate, isSpectator, hideSpectatorInfluence, timer, cue, onAction, onSelect }: {
  game: CoupGameState
  userId: string
  language: Language
  disabled: boolean
  showPrivate: boolean
  isSpectator: boolean
  hideSpectatorInfluence: boolean
  timer?: CoupBoardTimer
  cue?: CoupHistoryEvent
  onAction: (choice: CoupChoice) => void
  onSelect: () => void
}) {
  const text = coupMatchText[language]
  const tableRoot = useRef<HTMLDivElement>(null)
  const [inspection, setInspection] = useState<{ decisionId: number; role?: CoupRole }>()
  const [title, description] = phaseMessage(game, language, userId)
  const choice = game.choice
  const seat = isSpectator ? undefined : game.seats.find(player => player.userId === userId)
  const shownProof = game.pending?.proof
  const privateChoice = choice && ('slots' in choice || choice.phase === 'exchange') ? choice : null
  const inlineLoss = isChallengeInfluenceLoss(privateChoice)
  const privateDecision = showPrivate && privateChoice && seat
    ? <PrivateDecision key={game.decisionId} seat={seat} choice={privateChoice} language={language}
        disabled={disabled} timer={inlineLoss ? undefined : timer} inline={inlineLoss} onAction={onAction} onSelect={onSelect} />
    : null
  const seats = game.seats.map((player): CoupPlayerView => ({
    id: player.userId, name: player.displayName, avatarId: player.avatarId, coins: player.coins,
    influence: player.influence, hideActiveInfluence: hideSpectatorInfluence,
    isEliminated: player.eliminated, placement: player.placement,
    isTurn: game.turnOwnerId === player.userId && !game.result, isTarget: game.pending?.targetId === player.userId,
    isResponding: game.phase !== 'turn' && !game.timer?.expired && game.responderIds.includes(player.userId),
    reveal: cue?.type === 'revealed' && cue.userId === player.userId ? { slot: cue.slot, eventId: cue.id } : undefined,
    proof: shownProof?.userId === player.userId ? {
      slot: shownProof.slot, role: shownProof.role, eventId: cue?.id === shownProof.eventId ? shownProof.eventId : undefined,
    } : undefined,
    replacementSlot: cue?.type === 'proof-replaced' && cue.userId === player.userId ? cue.slot : undefined,
    coinEventId: cue?.type === 'coins' && cue.userId === player.userId ? cue.id : undefined,
    highlightedRole: player.userId === userId && inspection?.decisionId === game.decisionId ? inspection.role : undefined,
  }))
  return (
    <div ref={tableRoot} className="room-ui mx-auto w-full max-w-7xl px-3 pt-3 pb-24 sm:px-5">
      <CoupTable language={language} courtCount={game.courtCount} isSpectator={isSpectator}
        timer={privateDecision && !inlineLoss ? undefined : timer}
        exchangeEventId={cue?.type === 'exchange-drawn' || cue?.type === 'exchange-returned' ? cue.id : undefined}
        localPlayer={seat && seats.find(player => player.id === seat.userId)}
        opponents={isSpectator ? seats : seats.filter(player => player.id !== userId)}
        status={<CoupPhasePanel title={title} description={description}>
          {game.phase !== 'finished' && <span className="text-xs text-muted">{text.turnNumber(game.turn)}</span>}
          {cue && cue.id !== game.feedback?.eventId && <p key={cue.id} className="coup-event m-0 text-sm font-medium text-ink">
            {coupHistoryLabel(language, cue, (id) => playerName(game, id))}
          </p>}
        </CoupPhasePanel>}
        actions={isSpectator || game.result ? undefined : inlineLoss && privateDecision ? privateDecision
          : <MatchActions key={game.decisionId} game={game} seat={seat} language={language}
            disabled={disabled} onAction={onAction} onSelect={onSelect}
            onInspect={role => setInspection({ decisionId: game.decisionId, role })} />} />
      <CoupTransferAnimation table={tableRoot} event={cue} />
      {!inlineLoss && privateDecision}
    </div>
  )
}

function MatchActions({ game, seat, language, disabled, onAction, onInspect, onSelect }: {
  game: CoupGameState; seat?: Seat; language: Language; disabled: boolean
  onAction: (choice: CoupChoice) => void; onInspect: (role?: CoupRole) => void
  onSelect: () => void
}) {
  const [picking, setPicking] = useState<TargetedAction>()
  const [target, setTarget] = useState<string>()
  const text = coupMatchText[language]
  const choice = game.choice
  const handRoles = new Set(seat?.influence.flatMap(card => card.kind === 'active' ? [card.role] : []))
  const targets = choice?.phase === 'turn' ? choice.actions.find(({ action }) => action === picking)?.targetIds : undefined
  const disabledReasons: Partial<Record<CoupTurnAction, string>> = {}
  let state: CoupActionPanelState = {
    kind: 'waiting', message: game.phase === 'feedback' ? text.feedback : game.timer?.expired ? text.expired
      : game.hasPassed ? text.passed : seat?.eliminated ? coupText[language].eliminated : undefined,
  }
  if (choice?.phase === 'turn' && seat) {
    for (const action of Object.keys(coupTurnActions) as CoupTurnAction[]) {
      if (choice.actions.some((option) => option.action === action)) continue
      const { coins } = coupTurnActions[action] as { coins?: number }
      disabledReasons[action] = seat.coins >= 10 ? text.mandatoryCoup
        : coins !== undefined && seat.coins + coins < 0 ? text.insufficientCoins : text.noTarget
    }
    state = { kind: 'turn', disabledReasons }
  } else if (choice?.phase === 'action-challenge' || choice?.phase === 'block-challenge') {
    state = { kind: 'challenge' }
  } else if (choice?.phase === 'block') {
    state = { kind: 'block', roles: choice.roles }
  }

  function choose(action: CoupPanelChoice) {
    if (action.type !== 'declare') return onAction(action)
    if (!isTargeted(action.action)) return onAction({ type: 'declare', action: action.action })
    const { role } = COUP_ACTIONS[action.action]
    onSelect()
    onInspect(role)
    setPicking(action.action)
    setTarget(undefined)
  }

  if (!picking || !targets) return <CoupActionPanel language={language} state={state} onChoose={choose} disabled={disabled}
    handRoles={handRoles} onInspect={onInspect} />
  const { role } = COUP_ACTIONS[picking]
  return (
    <fieldset className="m-0 grid min-w-0 gap-2 rounded-xl border border-line bg-surface p-3" disabled={disabled}>
      <legend className="px-1 text-sm font-semibold">{coupText[language].actions[picking]} · {text.chooseTarget}
        {role && <> · {coupRoleTerm(language, role)} {handRoles.has(role) ? text.truthful : text.bluff}</>}
      </legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2">
        {game.seats.filter(player => targets.includes(player.userId)).map(player => (
          <label key={player.userId} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-paper p-2 has-checked:border-info-line has-checked:bg-info-surface">
            <input type="radio" autoFocus={player.userId === targets[0]} name="coup-target" checked={target === player.userId}
              onChange={() => { setTarget(player.userId); onSelect() }} />
            <MemberAvatar avatarId={player.avatarId} size={48} previewName={player.displayName} hoverOnly />
            <span className="min-w-0 flex-1 text-sm font-semibold wrap-anywhere">{player.displayName}</span>
            <CoupCoinCount count={player.coins} language={language} />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="primary-button" disabled={!target || !targets.includes(target)}
          onClick={() => target && onAction({ type: 'declare', action: picking, targetId: target })}>{text.confirmAction}</button>
        <button type="button" className="secondary-button" onClick={() => { setPicking(undefined); onInspect() }}>{translations[language].cancel}</button>
      </div>
    </fieldset>
  )
}

function PrivateDecision({ seat, choice, language, disabled, timer, inline, onAction, onSelect }: {
  seat: Seat; choice: PrivateChoice; language: Language; disabled: boolean; timer?: CoupBoardTimer
  inline: boolean
  onAction: (choice: CoupChoice) => void
  onSelect: () => void
}) {
  const titleId = useId()
  const [selected, setSelected] = useState<number[]>([])
  const text = coupMatchText[language]
  const { roles } = coupText[language]
  const exchanging = choice.phase === 'exchange'
  const proving = choice.phase === 'proof'
  const keepCount = exchanging ? choice.keepCount : 1
  const cards: { role: CoupRole; index: number; slot?: number }[] = exchanging
    ? choice.options.map((card, index) => ({ ...card, index }))
    : choice.slots.flatMap((slot) => {
      const card = seat.influence[slot]
      return card?.kind === 'active' ? [{ role: card.role, index: slot, slot }] : []
    })
  const title = exchanging ? text.exchange : proving ? text.proof : text.loss
  const help = exchanging ? text.exchangeHelp(keepCount) : proving ? cards.length ? text.proveHelp : text.cannotProve : text.revealHelp

  function confirm() {
    if (selected.length !== keepCount) return
    onAction(exchanging ? { type: 'finish-exchange', keep: selected }
      : { type: proving ? 'prove' : 'reveal', slot: selected[0] })
  }

  const content = (
    <>
      <h2 id={titleId} tabIndex={-1} data-choice-focus className="m-0 text-xl font-bold">{title}</h2>
      <p className="mt-1 mb-3 text-sm text-muted">{help}</p>
      {timer && <GameTimer language={language} timing={timer.timing} sound={timer.sound} />}
      <fieldset className="m-0 mt-3 grid min-w-0 gap-3 border-0 p-0" disabled={disabled}>
        {cards.length > 0 && <div className={`grid grid-cols-2 gap-2 ${inline ? 'max-w-60' : 'sm:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))]'}`}>
          {cards.map(({ role, index, slot }) => {
            const checked = selected.includes(index)
            return <button key={index} type="button" aria-pressed={checked} aria-label={text.cardChoice(roles[role], index + 1)}
              disabled={keepCount > 1 && selected.length === keepCount && !checked}
              className="grid justify-items-center gap-1 rounded-lg border border-line bg-surface p-2 text-center text-sm hover:enabled:bg-raised aria-pressed:border-info-line aria-pressed:bg-info-surface disabled:opacity-65"
              onClick={() => {
                setSelected(checked ? selected.filter(item => item !== index) : keepCount === 1 ? [index] : [...selected, index])
                onSelect()
              }}>
              <img src={coupRoleImages[role]} className="aspect-[2/3] w-full max-w-24 rounded object-contain" alt="" draggable={false} />
              <span className="font-semibold">{roles[role]}</span>
              {exchanging && <span className="text-xs text-muted">{slot === undefined ? text.courtCard : text.handCard}</span>}
            </button>
          })}
        </div>}
        <div className="flex flex-wrap gap-2">
          {cards.length > 0 && <button type="button" className="primary-button" disabled={selected.length !== keepCount} onClick={confirm}>
            {exchanging ? text.keep : proving ? text.prove : text.reveal}
          </button>}
          {proving && <button type="button" className={cards.length ? 'secondary-button' : 'primary-button'}
            onClick={() => onAction({ type: 'concede' })}>{text.concede}</button>}
        </div>
      </fieldset>
    </>
  )
  return inline ? (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border border-line bg-surface p-3">
      {content}
    </section>
  ) : (
    <ModalDialog titleId={titleId} className={dialogClass} dismissible={false} onClose={keepDialogOpen} initialFocus="[data-choice-focus]">
      {content}
    </ModalDialog>
  )
}

export function CoupMatchResult({ game, language, disabled, onReturn }: {
  game: CoupGameState; language: Language; disabled: boolean; onReturn: () => void
}) {
  const titleId = useId()
  const result = game.result
  if (!result) return null
  const text = coupMatchText[language]
  const placementById = new Map(result.standings.map(standing => [standing.userId, standing]))
  const players = [...result.players].sort((a, b) => (placementById.get(a.userId)?.placement ?? 0) - (placementById.get(b.userId)?.placement ?? 0))
  return (
    <ModalDialog titleId={titleId} className={`${dialogClass} sm:w-[min(48rem,calc(100%-1.5rem))]`} onClose={onReturn} dismissible={!disabled}>
      <h2 id={titleId} className="m-0 text-xl font-bold">{text.result}</h2>
      <p className="mt-1 mb-3 text-sm text-muted">{result.winnerId ? text.won(playerName(game, result.winnerId)) : text.aborted}</p>
      <ol className="m-0 mb-4 grid list-none gap-2 p-0 sm:grid-cols-2">
        {players.map(({ userId, coins, influence, stats }) => {
          const standing = placementById.get(userId)
          return (
            <li key={userId} className="grid content-start gap-2 rounded-lg border border-line bg-surface p-3">
              <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{playerName(game, userId)}</span>
                {standing && <span className="text-xs font-semibold text-muted">{text.placement(standing.placement)}</span>}
                {standing?.reason === 'departure' && <span className="text-xs text-muted">{text.departed}</span>}
                <CoupCoinCount count={coins} language={language} />
              </header>
              <div className="grid grid-cols-[repeat(2,minmax(0,4.5rem))] gap-2">
                {influence.map((card, slot) => <figure key={slot} className="m-0 grid justify-items-center gap-1 text-center">
                  <CoupInfluenceCard influence={card} language={language} />
                  <figcaption className="text-xs font-semibold wrap-anywhere">{coupText[language].roles[card.role]}</figcaption>
                </figure>)}
              </div>
              <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 border-t border-line pt-2 text-xs">
                <dt>{text.challengedStat}</dt><dd className="m-0 text-end tabular-nums">{stats.challenged}</dd>
                <dt>{text.bluffsStat}</dt><dd className="m-0 text-end tabular-nums">{stats.caughtBluffs} / {stats.bluffs}</dd>
                <dt>{text.challengesStat}</dt><dd className="m-0 text-end tabular-nums">{stats.successfulChallenges} / {stats.challenges}</dd>
              </dl>
            </li>
          )
        })}
      </ol>
      <button type="button" autoFocus className="primary-button" disabled={disabled} onClick={onReturn}>{text.returnToRoom}</button>
    </ModalDialog>
  )
}

export function CoupMatchHistory({ game, language }: { game: CoupGameState; language: Language }) {
  const list = useRef<HTMLOListElement>(null)
  const followLatest = useRef(true)

  useLayoutEffect(() => {
    const scroll = list.current
    if (scroll && followLatest.current) scroll.scrollTop = scroll.scrollHeight
  }, [game.history.length])

  if (!game.history.length) return <p className="m-0 p-3 text-sm text-muted">{coupMatchText[language].emptyHistory}</p>
  return (
    <ol ref={list} className="m-0 grid max-h-[min(50dvh,24rem)] list-none divide-y divide-line overflow-auto overscroll-contain p-0"
      onScroll={({ currentTarget: scroll }) => {
        followLatest.current = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 40
      }}>
      {game.history.map(event => <li key={event.id} className="px-3 py-2">
        <span className="block text-xs text-muted">{coupMatchText[language].turnNumber(event.turn)}</span>
        <span className="text-sm">{coupHistoryLabel(language, event, (id) => playerName(game, id))}</span>
      </li>)}
    </ol>
  )
}
