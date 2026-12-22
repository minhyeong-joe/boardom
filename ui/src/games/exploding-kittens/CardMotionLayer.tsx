import { createPortal } from 'react-dom'
import { CardFace } from './GamePieces'
import type { Flight } from './useCardMotion'

export function CardMotionLayer({ flights, announcement, onDiscardLanded }: {
  flights?: Flight[]; announcement?: string; onDiscardLanded?: (flight: Flight) => void
}) {
  if (!flights?.length) return null
  return createPortal(
    <>
      {flights.map(flight => <div key={flight.key} className="ek-flight" style={flight.position} aria-hidden="true"
        data-motion-from={flight.step.from} data-motion-to={flight.step.to} data-cue={flight.step.cue}
        data-staggered={Boolean(flight.step.delayMs) || undefined}
        onAnimationEnd={flight.step.to === 'discard' ? event => {
          if (event.target === event.currentTarget) onDiscardLanded?.(flight)
        } : undefined}>
        <CardFace card={flight.step.card} />
      </div>)}
      {announcement && <div key={flights[0].key} className="ek-flight-caption" style={flights[0].position}
        data-cue={flights[0].step.cue} role="status">{announcement}</div>}
    </>,
    document.body,
  )
}
