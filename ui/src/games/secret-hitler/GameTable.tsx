import { Bot } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { secretHitlerRoleCounts, type SecretHitlerGameView, type SecretHitlerHistoryEntry, type SecretHitlerParty } from '../../../../shared/secret-hitler-game.mjs'
import { SECRET_HITLER_PLAYER_COUNTS } from '../../../../shared/secret-hitler-room.mjs'
import { GameAssetDetails } from '../../components/GameAssetDetails'
import { MemberAvatar } from '../../components/MemberAvatar'
import type { Language } from '../../i18n/translations'
import { pieceImage } from './assets'
import { OfficePlacard, PolicyPile, PolicyTile } from './GamePieces'
import type { Office } from './GamePieces'
import { secretHitlerRules, secretHitlerText } from './i18n'
import { fascistPolicyEffects, type FascistBoardSize } from './pieces'

type TrackerPosition = 0 | 1 | 2 | 3

export function ElectionTracker({ position, language, embedded = false }: {
  position: TrackerPosition
  language: Language
  embedded?: boolean
}) {
  const label = `${secretHitlerText[language].tracker} · ${position}/3`
  const marker = <img className="sh-tracker-marker" style={{ '--position': position } as CSSProperties}
    src={pieceImage('board-tracker')} alt="" />
  const rules = secretHitlerRules[language]
  const details = <p className="mt-1 mb-0">{rules.tracker} {rules.chaos}</p>
  if (embedded) return <span className="sh-tracker-embedded" role="img" aria-label={label}>{marker}</span>

  return (
    <figure className="sh-tracker">
      <GameAssetDetails language={language} label={label} details={details} wrapperClassName="sh-inspect">
        <img src={pieceImage('board-election-tracker')} alt="" />
        {marker}
      </GameAssetDetails>
    </figure>
  )
}

type PolicyBoardProps = { enacted: number; language: Language; animatedSlot?: number; highlightedSlot?: number } & (
  { party: 'liberal'; tracker?: TrackerPosition } | { party: 'fascist'; size: FascistBoardSize }
)

function FascistPolicySlots({ enacted, language, size }: {
  enacted: number; language: Language; size: FascistBoardSize
}) {
  const text = secretHitlerText[language]
  return (
    <div className="sh-policy-hotspots">
      {fascistPolicyEffects[size].map((effect, index) => {
        const [name, instruction] = text.fascistEffects[effect]
        const label = [text.fascistSlot(index + 1), name, index < enacted ? text.enactedSlot : undefined].filter(Boolean).join(' · ')
        return (
          <GameAssetDetails key={index} language={language} label={label}
            details={instruction && <p className="mt-1 mb-0 text-left">{instruction}</p>} wrapperClassName="sh-policy-hotspot">
            {null}
          </GameAssetDetails>
        )
      })}
    </div>
  )
}

export function PolicyBoard(props: PolicyBoardProps) {
  const { party, enacted, language } = props
  const liberal = party === 'liberal'
  const file = liberal ? 'board-liberal' : `board-fascist-${props.size}`
  const text = secretHitlerText[language]
  const playerRange = liberal ? undefined : text.playerCount(props.size.replace('-', '–'))
  const name = liberal ? text.role.liberal : `${text.role.fascist} · ${playerRange}`
  const label = `${name} · ${text.enacted(enacted, liberal ? 5 : 6)}`
  const rules = secretHitlerRules[language]

  return (
    <figure className="sh-board" data-party={party}>
      <img src={pieceImage(file)} alt={liberal ? label : ''} />
      {!liberal && <GameAssetDetails language={language} label={label} wrapperClassName="sh-board-summary" details={
        <ul className="my-1 list-disc ps-4">
          {rules.win[party].map((condition) => <li key={condition}>{condition}</li>)}
        </ul>
      }>{null}</GameAssetDetails>}
      <div className="sh-board-policies" aria-hidden="true">
        {Array.from({ length: enacted }, (_, index) => (
          <span key={index} className="sh-board-slot" data-arriving={props.animatedSlot === index + 1 || undefined}
            data-power={props.highlightedSlot === index + 1 || undefined}>
            <PolicyTile party={party} language={language} onBoard />
          </span>
        ))}
      </div>
      {liberal && props.tracker !== undefined && <ElectionTracker position={props.tracker} language={language} embedded />}
      {!liberal && <FascistPolicySlots enacted={enacted} language={language} size={props.size} />}
      {!liberal && <GameAssetDetails language={language} label={playerRange ?? name} wrapperClassName="sh-board-setup" details={
        <p className="mt-1 mb-0">{rules.ordinaryFascists} · {props.size === '5-6' ? 1 : props.size === '7-8' ? 2 : 3}. {rules.hitlerVisibility}</p>
      }>{null}</GameAssetDetails>}
    </figure>
  )
}

export function PolicyTable({ state, language, cue }: {
  state: Pick<SecretHitlerGameView, 'board' | 'policies' | 'electionTracker' | 'deckCount' | 'discardCount' | 'power'>
  language: Language
  cue?: SecretHitlerHistoryEntry
}) {
  return (
    <div className="sh-mat-layout">
      <div data-sh-location="draw"><PolicyPile pile="draw" count={state.deckCount} language={language} /></div>
      <div className="sh-mat-boards">
        <div data-sh-location="fascist"><PolicyBoard party="fascist" size={state.board} enacted={state.policies.fascist} language={language}
          animatedSlot={cue?.type === 'policy' && cue.party === 'fascist' ? cue.slot : undefined}
          highlightedSlot={state.power ? state.policies.fascist : undefined} /></div>
        <div data-sh-location="liberal"><PolicyBoard party="liberal" enacted={state.policies.liberal} language={language}
          tracker={cue?.type === 'tracker' ? cue.value : state.electionTracker} /></div>
      </div>
      <div data-sh-location="discard"><PolicyPile pile="discard" count={state.discardCount} language={language} /></div>
    </div>
  )
}

export function RoleSetupSummary({ playerCount, language }: { playerCount: number; language: Language }) {
  const setupSize = Math.max(playerCount, SECRET_HITLER_PLAYER_COUNTS[0])
  const counts = secretHitlerRoleCounts(setupSize)
  return <p className="mt-3 mb-0 text-center text-sm text-muted">{secretHitlerText[language].roleSetup(setupSize, counts)}</p>
}

export type TableSeat = {
  id: string
  name: string
  revealedParty?: SecretHitlerParty
  office?: Office
  active?: boolean
  eliminated?: boolean
  target?: { selected: boolean; disabled: boolean; onSelect: () => void }
  onProfile?: () => void
  avatarId?: string
  isBot?: boolean
  status?: ReactNode
  ready?: boolean
  officeLabel?: string
  piece?: ReactNode
}

function SeatRow({ seats, language, bottom = false }: {
  seats: readonly TableSeat[]
  language: Language
  bottom?: boolean
}) {
  return (
    <ul className={`sh-seats ${bottom ? 'sh-seats-bottom' : ''}`}>
      {seats.map(({ id, name, revealedParty, active, office, piece, eliminated, target, onProfile, avatarId, isBot, status, ready, officeLabel }) => {
        const avatar = isBot ? <Bot size={44} className="sh-seat-bot shrink-0" aria-hidden="true" />
          : <MemberAvatar avatarId={avatarId} size={56} previewName={name} hoverOnly={!!target} />
        const seatName = <>{name}{status && <small data-ready={ready}>{status}</small>}</>
        return (
          <li key={id} className="sh-seat" data-active={active || undefined} data-eliminated={eliminated || undefined}
            data-selectable={target && !target.disabled || undefined} data-selected={target?.selected || undefined}
            onClickCapture={target && !target.disabled ? (event) => {
              if (event.detail === 0 || (event.target instanceof Element && event.target.closest('.sh-seat-tile'))) return
              // Card inspection remains available via hover and keyboard while pointer clicks choose the seat.
              event.stopPropagation()
              target.onSelect()
            } : undefined}>
            {target ? <button type="button" className="sh-seat-tile" aria-pressed={target.selected} disabled={target.disabled} onClick={target.onSelect}>
              {avatar}
              <span className="sh-seat-name" data-revealed-party={revealedParty}>{seatName}</span>
            </button> : <div className="sh-seat-tile">
              {avatar}
              {onProfile ? <button type="button" aria-haspopup="dialog" className="sh-seat-name cursor-pointer rounded hover:underline"
                data-revealed-party={revealedParty} onClick={onProfile}>{seatName}</button>
                : <span className="sh-seat-name" data-revealed-party={revealedParty}>{seatName}</span>}
            </div>}
            {office && <OfficePlacard key={`${office}:${officeLabel}`} office={office} language={language} label={officeLabel} />}
            {piece && <div className="sh-seat-piece">{piece}</div>}
          </li>
        )
      })}
    </ul>
  )
}

export function GameTable({ seats, language, facingSeatId, toolbar, footer, children, seating = false }: {
  seats: readonly TableSeat[]
  language: Language
  facingSeatId?: string
  toolbar?: ReactNode
  footer?: ReactNode
  children?: ReactNode
  seating?: boolean
}) {
  const facingIndex = seats.findIndex(({ id }) => id === facingSeatId)
  const split = seats.length === 1 && facingIndex === 0 ? 0 : Math.ceil(seats.length / 2)
  const nearCenter = split + Math.floor((seats.length - split - 1) / 2)
  const offset = facingIndex < 0 ? 0 : (facingIndex - nearCenter + seats.length) % seats.length
  const orderedSeats = [...seats.slice(offset), ...seats.slice(0, offset)]
  return (
    <div className={`sh-table${seating ? ' sh-table-seating' : ''}`}>
      {toolbar}
      <SeatRow seats={orderedSeats.slice(0, split)} language={language} />
      <div className="sh-table-surface">{children}</div>
      <SeatRow seats={orderedSeats.slice(split)} language={language} bottom />
      {footer}
    </div>
  )
}
