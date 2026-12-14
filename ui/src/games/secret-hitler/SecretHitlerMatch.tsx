import { Bot, Eye, EyeOff, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SecretHitlerAction, SecretHitlerDecision, SecretHitlerGameView, SecretHitlerParty } from '../../../../shared/secret-hitler-game.mjs'
import bulletHole from '../../assets/secret-hitler/bullet-hole.png'
import magnifyingGlass from '../../assets/secret-hitler/investigate-magnifying-glass.png'
import { MemberAvatar } from '../../components/MemberAvatar'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import type { Language } from '../../i18n/translations'
import { Ballot, IdentityCard, PartyMembershipCard, PolicyTile, VictoryBanner, type Identity } from './GamePieces'
import { GameTable, PolicyTable, RoleSetupSummary, type TableSeat } from './GameTable'
import { pieceImage } from './assets'
import { resultText, secretHitlerPlayText, secretHitlerText, tableFeedbackText } from './i18n'
import type { useTablePresentation } from './useTablePresentation'
import './match.css'

function identityFor(role: Identity['role'], index: number): Identity {
  if (role === 'hitler') return { role }
  if (role === 'fascist') return { role, portrait: ([1, 2, 3] as const)[index % 3] }
  return { role, portrait: ([1, 2, 3, 4, 5, 6] as const)[index % 6] }
}

function PolicyCards({ policies, selected, disabled, onChoose, language }: {
  policies: readonly { id: string; party: SecretHitlerParty }[]
  selected?: string
  disabled?: boolean
  onChoose?: (id: string) => void
  language: Language
}) {
  return (
    <div className="sh-policy-choices">
      {policies.map(({ id, party }) => <PolicyTile key={id} party={party} language={language} wrapperClassName="sh-policy-choice"
        action={onChoose ? { disabled, pressed: selected === id, onActivate: () => onChoose(id) } : undefined} />)}
    </div>
  )
}

function DecisionPanel({ decision, language, selected, chosenName, disabled, onChoose, onAction }: {
  decision: SecretHitlerDecision; language: Language; selected?: string; chosenName: string
  disabled: boolean; onChoose: (id: string) => void; onAction: (action: SecretHitlerAction) => void
}) {
  const text = secretHitlerPlayText[language]
  switch (decision.type) {
    case 'nominate':
      return <><h2>{text.nominate}</h2><p>{chosenName || text.nominateHint}</p>
        <button className="primary-button" type="button" disabled={disabled || !selected}
          onClick={() => selected && onAction({ type: 'nominate', targetUserId: selected })}>{text.nominate}</button></>
    case 'vote':
      return <><h2>{text.vote}</h2><p>{text.voteHint}</p>
        <div className="sh-vote-choices">
          <Ballot vote="yes" language={language} wrapperClassName="sh-policy-choice" action={{ disabled, onActivate: () => onAction({ type: 'vote', vote: 'ja' }) }} />
          <Ballot vote="no" language={language} wrapperClassName="sh-policy-choice" action={{ disabled, onActivate: () => onAction({ type: 'vote', vote: 'nein' }) }} />
        </div></>
    case 'discard':
    case 'enact':
      return <><h2>{text[decision.type]}</h2><p>{decision.type === 'discard' ? text.discardHint : text.enactHint}</p>
        <PolicyCards policies={decision.policies} language={language} selected={selected} disabled={disabled} onChoose={onChoose} />
        <div className="sh-decision-buttons">
          <button className="primary-button" type="button" disabled={disabled || !selected}
            onClick={() => selected && onAction({ type: decision.type, policyId: selected })}>{text[decision.type]}</button>
          {decision.type === 'enact' && decision.canRequestVeto && <button type="button" className="secondary-button" disabled={disabled}
            onClick={() => onAction({ type: 'request-veto' })}>{text.requestVeto}</button>}
        </div></>
    case 'respond-to-veto':
      return <><h2>{text.vetoQuestion}</h2><p>{text.vetoHint}</p>
        <div className="sh-decision-buttons">
          <button type="button" className="primary-button" disabled={disabled} onClick={() => onAction({ type: 'respond-to-veto', accept: true })}>{text.acceptVeto}</button>
          <button type="button" className="secondary-button" disabled={disabled} onClick={() => onAction({ type: 'respond-to-veto', accept: false })}>{text.refuseVeto}</button>
        </div></>
    case 'use-power': {
      const power = decision.power
      if (power === 'policy-peek') return <><h2>{text.power[power]}</h2><p>{text.peekHint}</p>
        <PolicyCards policies={decision.policies.map((party, index) => ({ id: String(index), party }))} language={language} />
        <button type="button" className="primary-button" disabled={disabled} onClick={() => onAction({ type: 'use-power' })}>{text.confirmPeek}</button></>
      const action = power === 'investigate-loyalty' ? text.investigate : power === 'special-election' ? text.appoint : text.execute
      return <><h2>{text.power[power]}</h2><p>{chosenName || text.targetHint}</p>
        <button type="button" className={power === 'execution' ? 'danger-button-subtle' : 'primary-button'} disabled={disabled || !selected}
          onClick={() => selected && onAction({ type: 'use-power', targetUserId: selected })}>{action}</button></>
    }
  }
}

export function SecretHitlerMatch({ game, language, userId, isSpectator, disabled, connected, feedback, fresh, members, onAction, onReturn, onProfile }: {
  game: SecretHitlerGameView; language: Language; userId: string; disabled: boolean; connected: boolean
  isSpectator: boolean
  feedback: ReturnType<typeof useTablePresentation>; fresh: boolean; members: readonly { userId: string; isConnected: boolean }[]
  onAction: (action: SecretHitlerAction) => void; onReturn: () => void; onProfile: (id: string) => void
}) {
  const text = secretHitlerPlayText[language]
  const pieces = secretHitlerText[language]
  const [initialRoleVisibility] = useState(Boolean(fresh && game.private))
  const [roleVisibility, setRoleVisibility] = useState<boolean>()
  const [hideResultRoles, setHideResultRoles] = useState(false)
  const [selection, setSelection] = useState<{ decisionId: number; id: string }>()
  const [dismissedInvestigation, setDismissedInvestigation] = useState<number>()
  const table = useRef<HTMLDivElement>(null)
  const decision = game.private?.decision
  const selected = selection?.decisionId === game.decisionId ? selection?.id : undefined
  const targetIds = decision && 'targetUserIds' in decision ? decision.targetUserIds : []
  const languageLabels = roomLobbyText[language]
  const name = (id: string) => game.seats.find(({ userId }) => userId === id)?.displayName ?? ''
  const latestElection = game.history.findLast((entry) => entry.type === 'election')
  const cue = feedback.cue
  let narration = cue && tableFeedbackText(cue, language, name)
  for (let index = game.history.length - 1; !narration && index >= 0; index--) {
    narration = tableFeedbackText(game.history[index], language, name)
  }
  const cueElection = cue && game.history.findLast((entry) => entry.type === 'election' && entry.round === cue.round)
  const cueChancellorId = cueElection?.type === 'election' ? cueElection.chancellorId : undefined
  const ballotReveal = cue?.type === 'election' ? cue : undefined
  const pendingReveal = latestElection && cue && cue.round === latestElection.round && cue.id < latestElection.id
  const showBallots = ballotReveal ?? (!pendingReveal && game.phase !== 'election' && latestElection &&
    latestElection.round >= game.round - 1 ? latestElection : undefined)
  const officeCandidates = game.phase === 'nomination' || game.phase === 'election'
  const inFeedback = game.phase === 'round-feedback' || game.phase === 'executive-feedback'
  const actor = inFeedback ? undefined : game.phase === 'chancellor-discard' ? game.chancellorId : game.presidentId
  const handOwner = game.phase === 'president-discard' ? game.presidentId : game.chancellorId
  const investigations = game.private?.history.filter((entry) => entry.type === 'investigate-loyalty') ?? []
  const investigationCue = !game.result && cue?.type === 'power-used' && cue.power === 'investigate-loyalty' ? cue : undefined
  const activeInvestigation = investigationCue
    ? investigations.find((entry) => entry.round === investigationCue.round && entry.targetUserId === investigationCue.targetUserId && entry.id > (dismissedInvestigation ?? 0))
    : undefined
  const showRoles = game.result ? !hideResultRoles : roleVisibility ?? initialRoleVisibility

  function choose(id: string) {
    feedback.selectSound()
    setSelection({ decisionId: game.decisionId, id })
  }

  function act(action: SecretHitlerAction) {
    feedback.selectSound()
    onAction(action)
  }

  useEffect(() => {
    if (!cue || !table.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const scope = table.current
    const node = (key: string) => [...scope.querySelectorAll<HTMLElement>('[data-sh-location]')].find((element) => element.dataset.shLocation === key)
    const flights: HTMLImageElement[] = []
    function fly(from: string, to: string, image: string, count = 1) {
      const start = node(from)?.getBoundingClientRect()
      const end = node(to)?.getBoundingClientRect()
      if (!start || !end || !start.width || !end.width) return
      for (let index = 0; index < count; index++) {
        const tile = document.createElement('img')
        tile.src = image
        tile.alt = ''
        tile.className = 'sh-flying-tile'
        tile.style.left = `${start.left + start.width / 2}px`
        tile.style.top = `${start.top + start.height / 2}px`
        scope.append(tile)
        flights.push(tile)
        const x = end.left + end.width / 2 - start.left - start.width / 2
        const y = end.top + end.height / 2 - start.top - start.height / 2
        const animation = tile.animate([
          { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0 },
          { transform: `translate(calc(-50% + ${x * .52}px), calc(-50% + ${y * .52 - 18}px)) rotate(${index * 6 - 7}deg)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(.65)`, opacity: 0 },
        ], { duration: 380, delay: index * 44, easing: 'ease-out', fill: 'both' })
        void animation.finished.then(() => tile.remove(), () => tile.remove())
      }
    }
    const back = pieceImage('board-policy')
    if (cue.type === 'policy-deal') fly('draw', cue.presidentId, back, 3)
    if (cue.type === 'policy-handoff') {
      fly(cue.presidentId, cue.chancellorId, back, 2)
      fly(cue.presidentId, 'discard', back)
    }
    if (cue.type === 'policy') fly(cue.source === 'chaos' ? 'draw' : cueChancellorId ?? 'draw', cue.party, pieceImage(`board-policy-${cue.party}`))
    if (cue.type === 'deck-replenished') fly('discard', 'draw', back, 2)
    if (cue.type === 'veto-response' && cue.accepted && cueChancellorId) fly(cueChancellorId, 'discard', back, 2)
    return () => flights.forEach((tile) => tile.remove())
  }, [cue, cueChancellorId])

  const seats: TableSeat[] = game.seats.map((seat, index) => {
    const mine = seat.userId === userId
    const knownRole = mine ? game.private?.role : game.private?.knownRoles.find(({ userId }) => userId === seat.userId)?.role
    const role = showRoles ? game.revealedRoles?.find(({ userId }) => userId === seat.userId)?.role ?? knownRole : undefined
    const identity = role && identityFor(role, index)
    const learningParty = activeInvestigation?.targetUserId === seat.userId
    const shownParty = learningParty ? activeInvestigation.party
      : showRoles && !identity ? investigations.find(({ targetUserId }) => targetUserId === seat.userId)?.party : undefined
    const revealedParty = shownParty ?? (role === 'hitler' ? 'fascist' : role)
    const office = seat.userId === game.presidentId ? 'president' : seat.userId === game.chancellorId ? 'chancellor' : undefined
    const ballot = showBallots?.ballots.find(({ userId }) => userId === seat.userId)
    const execution = seat.alive ? undefined : game.history.findLast((entry) =>
      entry.type === 'power-used' && entry.power === 'execution' && entry.targetUserId === seat.userId)
    const showImpact = !seat.alive && (!cue || !execution || cue.id >= execution.id)
    const submitted = game.votedUserIds.includes(seat.userId) || !!(pendingReveal && latestElection?.ballots.some(({ userId }) => userId === seat.userId))
    const status = !seat.alive ? text.eliminated : members.some((member) => member.userId === seat.userId && !member.isConnected)
      ? languageLabels.reconnecting : game.phase === 'nomination' && game.termLimitedChancellorIds.includes(seat.userId) ? text.termLimited
        : seat.isBot ? text.bot : mine ? text.you : undefined
    return {
      id: seat.userId, name: seat.displayName, revealedParty, office, eliminated: !seat.alive, status,
      officeLabel: officeCandidates && office ? office === 'president' ? text.presidentCandidate : text.chancellorCandidate : undefined,
      active: seat.alive && (game.phase === 'election' ? !submitted : actor === seat.userId) && !game.result,
      target: targetIds.includes(seat.userId) ? { selected: selected === seat.userId, disabled, onSelect: () => choose(seat.userId) } : undefined,
      onProfile: !mine && members.some((member) => member.userId === seat.userId) ? () => onProfile(seat.userId) : undefined,
      avatar: seat.isBot ? <Bot size={28} className="shrink-0" aria-hidden="true" /> : <MemberAvatar avatarId={seat.avatarId} size={32} />,
      piece: <div className="sh-live-seat-pieces" data-sh-location={seat.userId}>
        <div className="sh-seat-identity" data-briefing={fresh && game.round === 1 && (mine ? 'own' : role ? 'known' : 'dealt') || undefined}>
          {shownParty ? <PartyMembershipCard party={shownParty} language={language} />
            : <IdentityCard identity={identity || undefined} language={language} reveal={!!identity} />}
          {investigationCue?.targetUserId === seat.userId && investigationCue.presidentId !== userId &&
            <img className="sh-loyalty-scan" key={investigationCue.id} src={magnifyingGlass} alt="" />}
          {showImpact && <img className="sh-bullet-hole" src={bulletHole} alt="" data-impact={cue?.id === execution?.id && !!execution || undefined} />}
        </div>
        <span className="sr-only" aria-live="polite">{learningParty && `${seat.displayName} · ${pieces.membership} · ${pieces.role[activeInvestigation.party]}`}</span>
        {(ballot || submitted) && <div className="sh-seat-ballot" data-animated={!!ballotReveal || undefined} key={ballot ? `revealed-${showBallots?.id}` : 'sealed'}>
          <Ballot vote={ballot && (ballot.vote === 'ja' ? 'yes' : 'no')} language={language} reveal={!!ballotReveal} />
        </div>}
        {game.handCount > 0 && handOwner === seat.userId && <span className="sh-seat-hand" aria-label={pieces.cards(game.handCount)}>
          {Array.from({ length: game.handCount }, (_, index) => <PolicyTile key={index} language={language} />)}
        </span>}
      </div>,
    }
  })

  const waitingText = game.phase === 'executive-feedback' ? text.executiveFeedback
    : game.phase === 'round-feedback' ? text.roundFeedback
      : game.phase === 'election' ? game.private?.vote ? text.sealed : text.waitingBallots
        : actor ? text.waitingFor(name(actor)) : ''
  const roleToggleLabel = showRoles ? text.hideIdentity : text.showIdentity
  const roleToggleDisabled = isSpectator && !game.revealedRoles
  const toolbar = (
    <div className="sh-table-tools">
      <p className="sh-table-narration" role="status">{narration}</p>
      <button type="button" className="sh-table-tool" title={text.sound} aria-label={text.sound} aria-pressed={feedback.soundEnabled} onClick={feedback.toggleSound}>
        {feedback.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
      {(game.private || game.revealedRoles || isSpectator) && <button type="button" className="sh-table-tool"
        title={roleToggleDisabled ? text.spectatorRolesDisabled : roleToggleLabel} aria-label={roleToggleLabel}
        aria-pressed={showRoles} aria-disabled={roleToggleDisabled || undefined} onClick={roleToggleDisabled ? undefined : () => {
          feedback.selectSound()
          if (game.result) setHideResultRoles(showRoles)
          else {
            setDismissedInvestigation(investigations.at(-1)?.id)
            setRoleVisibility(!showRoles)
          }
        }}>
        {showRoles ? <Eye size={20} /> : <EyeOff size={20} />}
      </button>}
    </div>
  )
  const footer = (
    <div className="sh-table-footer">
      <div className="sh-decision" data-actionable={!!decision && connected || undefined} aria-busy={disabled && connected || undefined}>
        <div className="sh-action-tray">
          {game.result ? <div className="sh-match-result">
            {game.result.winner ? <VictoryBanner party={game.result.winner} language={language} /> : <h2>{text.closedMatch}</h2>}
            <p>{resultText(game.result, language, name)}</p>
            <button type="button" className="primary-button" onClick={onReturn} disabled={disabled}>{text.returnToRoom}</button>
          </div> : decision ? <DecisionPanel key={game.decisionId} decision={decision} language={language} disabled={disabled}
            selected={selected} chosenName={selected ? name(selected) : ''} onChoose={choose} onAction={act} />
            : <><h2>{waitingText}</h2>
              {game.private?.vote && <p>{pieces.vote[game.private.vote === 'ja' ? 'yes' : 'no']}</p>}
              {game.private?.pendingVetoHand && <PolicyCards policies={game.private.pendingVetoHand} language={language} />}
            </>}
        </div>
      </div>
    </div>
  )

  return (
    <section className="sh-match room-ui mx-auto w-full max-w-[92rem] px-3 pb-24 pt-4 sm:px-5">
      {!connected && <p role="status" className="mb-3 text-sm text-muted">{text.frozen}</p>}
      <div className="sh-live-table" ref={table}>
        <GameTable seats={seats} language={language} facingSeatId={userId} toolbar={toolbar} footer={footer}>
          <PolicyTable state={game} language={language} cue={cue} />
        </GameTable>
      </div>
      <RoleSetupSummary playerCount={game.seats.length} language={language} />
    </section>
  )
}
