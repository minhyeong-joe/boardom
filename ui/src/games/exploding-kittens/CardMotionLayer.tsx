import { createPortal } from 'react-dom'
import { CardFace } from './GamePieces'
import type { Flight } from './useCardMotion'

export function CardMotionLayer({ flights, announcement }: { flights?: Flight[]; announcement?: string }) {
  if (!flights?.length) return null
  return createPortal(
    <>
      {flights.map(({ key, step, position }) => <div key={key} className="ek-flight" style={position} aria-hidden="true"
        data-motion-from={step.from} data-motion-to={step.to} data-cue={step.cue} data-staggered={Boolean(step.delayMs) || undefined}>
        <CardFace card={step.card} />
      </div>)}
      {announcement && <div key={flights[0].key} className="ek-flight-caption" style={flights[0].position} role="status">{announcement}</div>}
    </>,
    document.body,
  )
}
