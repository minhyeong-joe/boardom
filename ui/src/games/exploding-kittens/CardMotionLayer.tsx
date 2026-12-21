import { createPortal } from 'react-dom'
import { CardFace } from './GamePieces'
import type { Flight } from './useCardMotion'

export function CardMotionLayer({ flight, announcement }: { flight?: Flight; announcement?: string }) {
  if (!flight) return null
  return createPortal(
    <div key={flight.key}>
      <div className="ek-flight" style={flight.position} aria-hidden="true"
        data-motion-from={flight.step.from} data-motion-to={flight.step.to} data-cue={flight.step.cue}>
        <CardFace card={flight.step.card} />
      </div>
      {announcement && <div className="ek-flight-caption" style={flight.position} role="status">{announcement}</div>}
    </div>,
    document.body,
  )
}
