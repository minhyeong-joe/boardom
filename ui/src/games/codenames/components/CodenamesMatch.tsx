import { Check, Circle, HatGlasses, Info, Trophy } from 'lucide-react'
import { useId, useState } from 'react'
import {
  isValidClue, type CodenamesAction, type CodenamesChoice, type CodenamesGameView,
} from '../../../../../shared/codenames-game.mjs'
import { CODENAMES_TEAMS, type CodenamesTeam } from '../../../../../shared/codenames-room.mjs'
import { GamePieceDetailsDialog } from '../../../components/GamePieceDetailsDialog'
import { GameTimer, type GameTimerSound } from '../../../components/GameTimer'
import { MemberAvatar } from '../../../components/MemberAvatar'
import { useTouchInspection } from '../../../components/useTouchInspection'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { codenamesPlayText, codenamesText, codenamesWaitingText } from '../i18n'
import { IdentityCardArt, WordCard, WordCardGrid } from './WordCard'
import './codenames-motion.css'

const teamStyle = { red: 'border-danger-red/40 bg-danger-red/10 text-danger-red', blue: 'border-info-line bg-info-surface text-info' }
const teamBadge = { red: 'bg-danger-fill text-white', blue: 'bg-action-blue text-white' }
const fieldClass = 'min-h-11 w-full rounded-lg border border-field-line bg-field px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-focus-blue'

function VoteMarker({ voter }: { voter: CodenamesGameView['players'][number] }) {
  return <span className="block size-[min(32cqi,1.75rem)] shrink-0 overflow-hidden rounded-full border border-info bg-paper shadow-sm [&>span:first-child]:w-full [&_[data-avatar-id]]:size-full">
    <MemberAvatar avatarId={voter.avatarId} size={28} previewName={voter.displayName} hoverOnly />
    <span className="sr-only">{voter.displayName}</span>
  </span>
}

export function CodenamesGameStatus({ game, language }: { game: CodenamesGameView; language: Language }) {
  const labels = codenamesPlayText[language]
  const { teams } = codenamesWaitingText[language]
  const score = (team: CodenamesTeam) => (
    <div className={`grid place-content-center gap-0.5 rounded-lg border px-1 py-1 text-center sm:px-3 ${teamStyle[team]}`}>
      <span className="text-xs leading-tight font-bold">{labels.teamColor[team]}</span>
      <span className="text-xl leading-none font-extrabold tabular-nums sm:text-2xl" aria-hidden="true">
        {game.remainingAgents[team]}
      </span>
      <span className="sr-only">{labels.remaining(game.remainingAgents[team])}</span>
    </div>
  )
  return (
    <div className="grid w-full max-w-lg grid-cols-[minmax(2.75rem,1fr)_minmax(0,2fr)_minmax(2.75rem,1fr)] gap-1 rounded-xl border border-line bg-paper p-1 shadow-sm sm:gap-2">
      {score('red')}
      <span key={game.turnNumber} className={`codenames-status-in flex min-w-0 items-center justify-center gap-1.5 self-center rounded-full border px-1.5 py-1.5 text-center text-xs leading-tight font-bold sm:px-2.5 sm:text-sm ${teamStyle[game.currentTeam]}`} role="status">
        <HatGlasses size={16} className="hidden shrink-0 sm:block" aria-hidden="true" />
        <span>{game.phase === 'preparation' ? labels.preparation : labels.turn(teams[game.currentTeam])}</span>
      </span>
      {score('blue')}
    </div>
  )
}

function ClueForm({ language, maximum, disabled, draft, onDraft, onGive }: {
  language: Language
  maximum: number
  disabled: boolean
  draft?: CodenamesGameView['clueDraft']
  onDraft?: (word: string, number: number) => void
  onGive: (word: string, number: number) => void
}) {
  const labels = codenamesPlayText[language]
  const hintId = useId()
  const [word, setWord] = useState(draft?.word ?? '')
  const [number, setNumber] = useState(draft?.number ?? 1)
  const valid = isValidClue(word)
  return (
    <form className="grid gap-2" onSubmit={(event) => {
      event.preventDefault()
      if (valid && !disabled) onGive(word.normalize('NFC'), number)
    }}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="grid gap-1 text-sm font-semibold">
          {labels.clueWord}
          <input className={fieldClass} value={word} onChange={(event) => {
            const value = event.target.value
            setWord(value)
            onDraft?.(value, number)
          }}
            autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" aria-describedby={hintId} aria-invalid={!!word && !valid} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {labels.clueNumber}
          <select className={fieldClass} value={number} onChange={(event) => {
            const value = Number(event.target.value)
            setNumber(value)
            onDraft?.(word, value)
          }}>
            {Array.from({ length: maximum }, (_, index) => index + 1).map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <button type="submit" className="primary-button col-span-2 sm:col-span-1" disabled={disabled || !valid}>
          {labels.giveClue}
        </button>
      </div>
      <p id={hintId} className={`m-0 text-xs ${word && !valid ? 'text-danger-red' : 'text-muted'}`}>{labels.clueHint}</p>
    </form>
  )
}

function TeamRosters({ game, language, profileMemberIds, onOpenProfile }: {
  game: CodenamesGameView
  language: Language
  profileMemberIds: ReadonlySet<string>
  onOpenProfile: (userId: string) => void
}) {
  const labels = codenamesPlayText[language]
  const { teams } = codenamesWaitingText[language]

  return (
    <div className="grid grid-cols-2 content-start gap-2 sm:gap-3 lg:sticky lg:top-4 lg:col-start-1 lg:row-start-1 lg:grid-cols-1">
      {CODENAMES_TEAMS.map((team) => (
        <section key={team} className={`min-w-0 rounded-xl border shadow-sm ${teamStyle[team]}`}>
          <header className="flex items-center gap-1.5 rounded-t-[inherit] border-b border-current/20 bg-current/5 px-2 py-2 sm:px-3">
            <HatGlasses size={18} className="shrink-0" aria-hidden="true" />
            <h2 className="m-0 min-w-0 flex-1 text-sm font-bold">{teams[team]}</h2>
          </header>
          <ul className="m-0 grid list-none gap-1 px-1.5 py-2 sm:px-2">
            {game.players.filter((member) => member.team === team)
              .sort((first, second) => Number(second.role === 'spymaster') - Number(first.role === 'spymaster'))
              .map((member) => {
                const spymaster = member.role === 'spymaster'
                const nameClass = `min-w-0 text-left text-xs wrap-anywhere text-ink ${spymaster ? 'font-bold' : 'font-medium'}`
                return (
                  <li key={member.userId}
                    className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border px-1.5 py-1 sm:px-2 ${spymaster ? 'border-current/25 bg-current/5' : 'border-transparent'}`}>
                    <div className="flex min-w-0 flex-[1_1_6.5rem] items-center gap-1.5">
                      <MemberAvatar avatarId={member.avatarId} size={48} previewName={member.displayName} />
                      {profileMemberIds.has(member.userId) ? (
                        <button type="button" className={`${nameClass} cursor-pointer rounded hover:underline`}
                          aria-haspopup="dialog" onClick={() => onOpenProfile(member.userId)}>{member.displayName}</button>
                      ) : <span className={nameClass}>{member.displayName}</span>}
                    </div>
                    {spymaster && <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[0.625rem] font-bold leading-tight ${teamBadge[team]}`}>
                      <HatGlasses size={11} aria-hidden="true" />{labels.spymaster}
                    </span>}
                  </li>
                )
              })}
            {game.automatedTeam === team && <li className="px-2 py-1.5 text-xs text-muted">{labels.automatedTeam}</li>}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function CodenamesMatch({ game, language, userId, disabled, timerSound, onAction, onReturn, profileMemberIds, onOpenProfile }: {
  game: CodenamesGameView
  language: Language
  userId: string
  disabled: boolean
  timerSound?: GameTimerSound
  onAction: (action: CodenamesAction) => void
  onReturn?: () => void
  profileMemberIds: ReadonlySet<string>
  onOpenProfile: (userId: string) => void
}) {
  const labels = codenamesPlayText[language]
  const { identities } = codenamesText[language]
  const { teams } = codenamesWaitingText[language]
  const [inspection, setInspection] = useState<{ matchId: string; tileId: string }>()
  const [showWords, setShowWords] = useState(false)
  const touchInspection = useTouchInspection()
  const inspectedTile = touchInspection && inspection?.matchId === game.matchId
    ? game.tiles.find((tile) => tile.id === inspection.tileId)
    : undefined
  const inspectedVoters = inspectedTile ? game.players.filter((member) =>
    game.votes.some(({ userId, choice }) => userId === member.userId && choice?.type === 'tile' && choice.tileId === inspectedTile.id)) : []
  const inspect = (tileId: string) => setInspection({ matchId: game.matchId, tileId })
  const player = game.players.find((member) => member.userId === userId)
  const vote = game.votes.find((entry) => entry.userId === userId)
  const selectedChoice = vote?.choice
  const selectedTile = selectedChoice?.type === 'tile' ? game.tiles.find((tile) => tile.id === selectedChoice.tileId) : undefined
  const roundId = game.roundId
  const canChoose = !!vote && !vote.confirmed && !disabled
  const select = (choice: CodenamesChoice) => {
    if (canChoose && roundId) onAction({ type: 'select', roundId, choice })
  }
  const isVoting = game.phase === 'voting'
  const canEndTurn = isVoting && game.guessesMadeThisTurn > 0
  const endTurnVoters = game.players.filter((member) =>
    game.votes.some((entry) => entry.userId === member.userId && entry.choice?.type === 'end-turn'))
  const ended = game.phase === 'game-over'
  const showBoardKey = ended && showWords
  const canClue = player?.team === game.currentTeam && player.role === 'spymaster'
  const ownsClock = (game.phase === 'preparation' && player?.role === 'spymaster') ||
    (game.phase === 'clue-giving' && canClue) || (isVoting && vote && !vote.confirmed)
  const lastReveal = game.history.findLast((entry) => entry.type === 'reveal')
  const revealedWord = game.tiles.find((tile) => tile.id === lastReveal?.tileId)?.word
  const pendingWord = game.tiles.find((tile) => tile.id === game.pendingTileId)?.word
  const showReveal = game.phase === 'revealing' || canEndTurn
  const endedOnReveal = game.endReason === 'assassin' || game.endReason === 'all-agents'
  const correctReveal = lastReveal?.identity === game.currentTeam
  const revealMessage = lastReveal && revealedWord
    ? labels.revealOutcome(revealedWord, identities[lastReveal.identity], correctReveal) : null
  const reason = game.endReason === 'all-agents' ? labels.allAgents
    : game.endReason === 'assassin' ? labels.assassin(teams[game.currentTeam])
      : game.endReason === 'forfeit' ? labels.forfeit : labels.aborted

  return (
    <div className="mx-auto grid w-full max-w-5xl items-start gap-3 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-4">
      <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-start-1">
        {ended && (
          <section className="codenames-status-in grid justify-items-center gap-2 rounded-xl border border-line bg-paper px-4 py-5 text-center" aria-live="polite">
            {game.winner && <Trophy size={24} className="text-warning" aria-hidden="true" />}
            <h2 className="m-0 text-xl font-bold">{game.winner ? labels.winner(teams[game.winner]) : codenamesWaitingText[language].matchFinished}</h2>
            {endedOnReveal && revealMessage && (
              <p className={`m-0 text-sm font-semibold ${correctReveal ? 'text-positive' : 'text-ink'}`}>{revealMessage}</p>
            )}
            <p className="m-0 text-sm text-muted">{reason}</p>
            {onReturn && <button type="button" disabled={disabled} className="secondary-button" onClick={onReturn}>
              {codenamesWaitingText[language].returnToWaitingRoom}
            </button>}
          </section>
        )}
        {!ended && game.clue && (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 text-sm">
            <strong className="wrap-anywhere text-base sm:text-lg">
              {game.clue.word || labels.noClue}{' '}
              <span className={`rounded-md px-2 py-0.5 text-sm tabular-nums ${teamBadge[game.currentTeam]}`}>{game.clue.number}</span>
            </strong>
            <span className="text-muted">{labels.guesses(game.guessesRemaining)}</span>
          </div>
        )}
        <WordCardGrid label={labels.board}>
          {game.tiles.map((tile) => {
            const markers = game.votes.filter((entry) => entry.choice?.type === 'tile' && entry.choice.tileId === tile.id)
            const isPending = game.phase === 'resolving' && game.pendingTileId === tile.id
            const isLatestReveal = !showBoardKey && (showReveal || endedOnReveal) && lastReveal?.tileId === tile.id
            const faceState = tile.revealed && !showBoardKey ? 'revealed' : 'key'
            const canVoteForTile = isVoting && vote && !vote.confirmed && !tile.revealed
            return (
              <WordCard key={tile.id} word={tile.word} wordLanguage={game.wordLanguage}
                face={tile.identity ? { state: faceState, identity: tile.identity, label: identities[tile.identity] } : undefined}
                motion={isPending ? 'pending' : isLatestReveal ? 'revealed' : undefined}
                selected={isPending || isLatestReveal || (isVoting && vote?.choice?.type === 'tile' && vote.choice.tileId === tile.id)}
                disabled={canVoteForTile && disabled}
                onSelect={canVoteForTile ? () => select({ type: 'tile', tileId: tile.id }) : undefined}
                onInspect={touchInspection && !canVoteForTile ? () => inspect(tile.id) : undefined}
              >
                {markers.length > 0 && <span className="absolute inset-x-[8%] top-[7%] flex justify-end gap-px [container-type:inline-size]">
                  {markers.map((marker) => {
                    const voter = game.players.find((member) => member.userId === marker.userId)
                    if (!voter) return null
                    return <VoteMarker key={voter.userId} voter={voter} />
                  })}
                </span>}
              </WordCard>
            )
          })}
        </WordCardGrid>
        {ended && (
          <button type="button" role="switch" aria-checked={showBoardKey} onClick={() => setShowWords((current) => !current)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-3 justify-self-center rounded-lg px-3 text-sm font-semibold text-ink hover:bg-raised">
            {labels.showWords}
            <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full border border-field-line transition-colors ${showBoardKey ? 'bg-action-green' : 'bg-raised'}`}>
              <span className={`absolute left-0.5 top-0.75 size-4 rounded-full transition-transform ${showBoardKey ? 'translate-x-5 bg-white' : 'bg-muted'}`} />
            </span>
          </button>
        )}
        {!ended && <section className="grid gap-3 rounded-xl border border-line bg-paper p-3 sm:p-4">
          {game.phase === 'preparation' && <p role="status" className="m-0 text-sm text-muted">
            {player?.role === 'spymaster' && <>{labels.prepareClues} </>}{labels.goesFirst(teams[game.startingTeam])}
          </p>}
          {game.phase === 'clue-giving' && (canClue
            ? <ClueForm key={game.turnNumber} language={language} maximum={game.remainingAgents[game.currentTeam]} disabled={disabled}
              draft={game.clueDraft}
              onDraft={game.pace === 'timed' ? (word, number) => onAction({ type: 'clue-draft', turnNumber: game.turnNumber, word, number }) : undefined}
              onGive={(word, number) => onAction({ type: 'clue', turnNumber: game.turnNumber, word, number })} />
            : <p role="status" className="m-0 text-sm text-muted">{labels.waitClue}</p>)}
          {game.phase === 'automated-turn' && <p role="status" className="m-0 text-sm text-muted">{labels.automated}</p>}
          {game.phase === 'resolving' && pendingWord && <p role="status" className="codenames-status-in m-0 text-sm font-semibold">{labels.aboutToReveal(pendingWord)}</p>}
          {showReveal && revealMessage && <p role="status" className={`m-0 text-sm font-semibold ${correctReveal ? 'text-positive' : 'text-ink'}`}>
            {revealMessage}
          </p>}
          {isVoting && <>
            {(!canEndTurn || !vote || vote.confirmed) && <p className="m-0 text-sm font-semibold">{vote && !vote.confirmed ? labels.selectWord : labels.waitVotes}</p>}
            {touchInspection && selectedTile && (
              <button type="button" aria-haspopup="dialog" onClick={() => inspect(selectedTile.id)}
                className="flex min-h-11 w-fit max-w-full cursor-pointer items-center gap-2 rounded-lg border border-info-line bg-info-surface px-3 text-start text-sm font-semibold text-info hover:underline">
                <span className="min-w-0 wrap-anywhere">{labels.selectedWord(selectedTile.word)}</span>
                <Info size={16} className="shrink-0" aria-hidden="true" />
              </button>
            )}
            {(vote || canEndTurn) && <div className="flex flex-wrap items-center gap-2">
              {canEndTurn && <div className="flex max-w-full flex-wrap items-center gap-1.5">
                <button type="button" className="min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold enabled:cursor-pointer enabled:hover:bg-raised aria-pressed:border-info-line aria-pressed:bg-info-surface aria-pressed:text-info"
                  aria-pressed={vote?.choice?.type === 'end-turn'} disabled={!canChoose} onClick={() => select({ type: 'end-turn' })}>
                  {labels['end-turn']}
                </button>
                {endTurnVoters.map((voter) => (
                  <MemberAvatar key={voter.userId} avatarId={voter.avatarId} size={32} previewName={voter.displayName} />
                ))}
              </div>}
              {vote && <button type="button" className="primary-button ml-auto" disabled={!canChoose || !vote.choice || !roundId}
                onClick={() => { if (roundId) onAction({ type: 'confirm', roundId }) }}>
                {vote.confirmed ? labels.confirmed : labels.confirm}
              </button>}
            </div>}
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {game.votes.map((entry) => {
                const voter = game.players.find((member) => member.userId === entry.userId)
                if (!voter) return null
                const Icon = entry.confirmed ? Check : Circle
                return <li key={entry.userId} className="min-w-0 max-w-full">
                  <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-xs"
                    title={entry.confirmed ? labels.confirmed : labels.unconfirmed}>
                    <MemberAvatar avatarId={voter.avatarId} size={32} previewName={voter.displayName} /><span className="min-w-0 wrap-anywhere">{voter.displayName}</span>
                    <Icon size={entry.confirmed ? 14 : 10} className={entry.confirmed ? 'text-positive' : 'text-muted'} aria-hidden="true" />
                    <span className="sr-only">{entry.confirmed ? labels.confirmed : labels.unconfirmed}</span>
                  </span>
                </li>
              })}
            </ul>
          </>}
        </section>}
        {!ended && game.timer && (
          <GameTimer language={language} timing={game.timer} sound={ownsClock ? timerSound : undefined} />
        )}
      </div>
      <TeamRosters game={game} language={language} profileMemberIds={profileMemberIds} onOpenProfile={onOpenProfile} />
      {inspectedTile && (
        <GamePieceDetailsDialog title={inspectedTile.word} closeLabel={translateRoom(language, 'close')} onClose={() => setInspection(undefined)}>
          <div className="mt-2 space-y-2 border-t border-line pt-3 text-sm">
            {!showBoardKey && inspectedTile.identity && inspectedTile.revealed && (
              <IdentityCardArt identity={inspectedTile.identity} className="aspect-[3/2] max-w-52 object-cover" />
            )}
            <p className="m-0">
              {inspectedTile.identity ? identities[inspectedTile.identity] : labels.unrevealed}
            </p>
            {inspectedVoters.length > 0 && (
              <ul aria-label={labels.cardVotes} className="m-0 space-y-1">
                {inspectedVoters.map((member) => <li key={member.userId} className="wrap-anywhere">{member.displayName}</li>)}
              </ul>
            )}
          </div>
        </GamePieceDetailsDialog>
      )}
    </div>
  )
}
