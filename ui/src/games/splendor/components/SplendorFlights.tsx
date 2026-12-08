import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { SplendorFlight } from '../useSplendorFeedback'
import { Card } from './Card'
import { Gem } from './Gem'
import { Noble } from './Noble'

function center(bounds: DOMRect) {
  return {
    x: Math.max(0, Math.min(window.innerWidth, bounds.x + bounds.width / 2)),
    y: Math.max(0, Math.min(window.innerHeight, bounds.y + bounds.height / 2)),
  }
}

export function SplendorFlights({ flights }: { flights: SplendorFlight[] }) {
  return createPortal(
    <div aria-hidden="true" className="splendor-flights">
      {flights.map(({ piece, from, to, delay }, index) => {
        const start = center(from)
        const end = center(to)
        const width = Math.min(from.width, piece.type === 'gem' ? 36 : 72)
        const style = {
          left: start.x,
          top: start.y,
          width,
          animationDelay: `${delay}ms`,
          '--travel-x': `${end.x - start.x}px`,
          '--travel-y': `${end.y - start.y}px`,
        } as CSSProperties
        return (
          <span className="splendor-flight" key={index} style={style}>
            {piece.type === 'gem' && <Gem gem={piece.gem} alt="" className="block w-full" />}
            {piece.type === 'card' && <Card {...piece.card} alt="" className="block w-full" />}
            {piece.type === 'back' && <Card tier={piece.tier} alt="" className="block w-full" />}
            {piece.type === 'noble' && <Noble noble={piece.noble.id} label="" className="w-full rounded-md" />}
          </span>
        )
      })}
    </div>,
    document.body,
  )
}
