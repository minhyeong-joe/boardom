import { createPortal } from 'react-dom'
import { CardFace } from './GamePieces'
import type { Flight } from './useCardMotion'

export function CardMotionLayer({ flight }: { flight?: Flight }) {
  if (!flight) return null
  return createPortal(
    <div key={flight.key} className="ek-flight" style={flight.position} aria-hidden="true"
      data-motion-from={flight.step.from} data-motion-to={flight.step.to} data-cue={flight.step.cue}>
      <CardFace card={flight.step.card} />
    </div>,
    document.body,
  )
}
