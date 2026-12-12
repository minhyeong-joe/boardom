import type { CSSProperties, ReactNode } from 'react'
import { GameAssetDetails } from '../../components/GameAssetDetails'
import type { Language } from '../../i18n/translations'
import { pieceImage } from './assets'
import { OfficePlacard, PolicyTile } from './GamePieces'
import type { Office } from './GamePieces'
import { secretHitlerText } from './i18n'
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
  if (embedded) return <span className="sh-tracker-embedded" role="img" aria-label={label}>{marker}</span>

  return (
    <figure className="sh-tracker" aria-label={label}>
      <img src={pieceImage('board-election-tracker')} alt="" />
      {marker}
    </figure>
  )
}

type PolicyBoardProps = { enacted: number; language: Language } & (
  { party: 'liberal'; tracker?: TrackerPosition } | { party: 'fascist'; size: FascistBoardSize }
)

function FascistPolicySlots({ size, language }: { size: FascistBoardSize; language: Language }) {
  const text = secretHitlerText[language]
  return (
    <div className="sh-policy-hotspots">
      {fascistPolicyEffects[size].map((effect, index) => {
        const [name, instruction] = text.fascistEffects[effect]
        return (
          <GameAssetDetails key={index} language={language} label={`${text.fascistSlot(index + 1)} · ${name}`}
            details={<p className="mt-1 mb-0 text-left">{instruction}</p>} wrapperClassName="sh-policy-hotspot">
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
  const name = liberal ? text.role.liberal : `${text.role.fascist} · ${text.playerCount(props.size)}`
  const label = `${name} · ${text.enacted(enacted, liberal ? 5 : 6)}`

  return (
    <figure className="sh-board" data-party={party}>
      <img src={pieceImage(file)} alt={label} />
      <div className="sh-board-policies" aria-hidden="true">
        {Array.from({ length: enacted }, (_, index) => <PolicyTile key={index} party={party} language={language} onBoard />)}
      </div>
      {liberal && props.tracker !== undefined && <ElectionTracker position={props.tracker} language={language} embedded />}
      {!liberal && <FascistPolicySlots size={props.size} language={language} />}
    </figure>
  )
}

export type TableSeat = {
  id: string
  name: string
  office?: Office
  active?: boolean
  piece?: ReactNode
}

function SeatRow({ seats, language, bottom = false }: {
  seats: readonly TableSeat[]
  language: Language
  bottom?: boolean
}) {
  return (
    <ul className={`sh-seats ${bottom ? 'sh-seats-bottom' : ''}`}>
      {seats.map(({ id, name, active, office, piece }) => (
        <li key={id} className="sh-seat" data-active={active || undefined}>
          <div className="sh-seat-tile">
            <span className="sh-seat-token" aria-hidden="true">{Array.from(name)[0]}</span>
            <span className="sh-seat-name">{name}</span>
          </div>
          {office && <OfficePlacard office={office} language={language} />}
          <div className="sh-seat-piece">{piece}</div>
        </li>
      ))}
    </ul>
  )
}

export function GameTable({ seats, language, children }: {
  seats: readonly TableSeat[]
  language: Language
  children: ReactNode
}) {
  const split = Math.ceil(seats.length / 2)
  return (
    <div className="sh-table">
      <SeatRow seats={seats.slice(0, split)} language={language} />
      <div className="sh-table-surface">{children}</div>
      <SeatRow seats={seats.slice(split)} language={language} bottom />
    </div>
  )
}
