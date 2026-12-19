import { useEffect, type RefObject } from 'react'
import type { CoupHistoryEvent } from '../../../../shared/coup-game.mjs'
import { cardBack, coin } from './assets'

export function CoupTransferAnimation({ table, event }: {
  table: RefObject<HTMLDivElement | null>
  event?: CoupHistoryEvent
}) {
  useEffect(() => {
    const root = table.current
    if (!root || !event || !root.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seat = (userId: string) => root.querySelector(`[data-coup-seat="${CSS.escape(userId)}"] header`)
    const court = root.querySelector('[data-coup-court]')
    const treasury = root.querySelector('[data-coup-treasury]')
    const pieces: { image: HTMLImageElement; flight: Animation }[] = []
    function fly(asset: string, fromElement: Element | null, toElement: Element | null, width: number, delay: number, duration = 720) {
      if (!root || !fromElement || !toElement) return
      const from = fromElement.getBoundingClientRect()
      const to = toElement.getBoundingClientRect()
      const x = to.left + to.width / 2 - from.left - from.width / 2
      const y = to.top + to.height / 2 - from.top - from.height / 2
      const image = document.createElement('img')
      image.src = asset
      image.alt = ''
      image.setAttribute('aria-hidden', 'true')
      image.className = 'coup-transfer'
      Object.assign(image.style, {
        left: `${from.left + from.width / 2 - width / 2}px`,
        top: `${from.top + from.height / 2 - width / 2}px`,
        width: `${width}px`,
      })
      root.append(image)
      const flight = image.animate([
        { transform: 'scale(.65)', opacity: 0 },
        { transform: `translate(${x / 2}px, ${y / 2 - 24}px) scale(1.12)`, opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(.75)`, opacity: 0.15 },
      ], { duration, delay, easing: 'ease-in-out', fill: 'both' })
      flight.onfinish = () => image.remove()
      pieces.push({ image, flight })
    }

    let shuffle: Animation | undefined
    if (event.type === 'proof-replaced') {
      const slot = root.querySelector(`[data-coup-seat="${CSS.escape(event.userId)}"] [data-coup-slot="${event.slot}"]`)
      const deck = court?.querySelector('span') ?? null
      fly(cardBack, slot, deck, 32, 0, 410)
      shuffle = deck?.animate([
        { transform: 'translateX(0) rotate(0)' },
        { transform: 'translateX(5px) rotate(8deg)' },
        { transform: 'translateX(-4px) rotate(-7deg)' },
        { transform: 'translateX(0) rotate(0)' },
      ], { delay: 370, duration: 300, easing: 'ease-in-out' })
      fly(cardBack, deck, slot, 32, 660, 540)
    } else if (event.type === 'coins') {
      const from = event.fromUserId ? seat(event.fromUserId) : event.amount > 0 ? treasury : seat(event.userId)
      const to = event.amount > 0 ? seat(event.userId) : treasury
      for (let index = 0; index < Math.min(Math.abs(event.amount), 3); index++) fly(coin, from, to, 25, 95 * index)
    } else if (event.type === 'exchange-drawn' || event.type === 'exchange-returned') {
      const from = event.type === 'exchange-drawn' ? court : seat(event.userId)
      const to = event.type === 'exchange-drawn' ? seat(event.userId) : court
      fly(cardBack, from, to, 32, 0)
      fly(cardBack, from, to, 32, 95)
    }
    return () => {
      shuffle?.cancel()
      for (const { image, flight } of pieces) {
        flight.cancel()
        image.remove()
      }
    }
  }, [event, table])
  return null
}
