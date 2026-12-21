import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS } from '../../../../shared/exploding-kittens-game.mjs'
import cardSound from '../../assets/audio/card.mp3'
import explosionSound from '../../assets/audio/explosion.wav'
import type { Card } from './cards'
import { motionBatchDuration, motionDuration, type CardLocation, type CardMotion } from './cardMotion'

export type Flight = {
  key: number
  step: CardMotion
  position: CSSProperties
}

function location(root: HTMLElement, name: CardLocation, handCount = false) {
  const anchor = root.querySelector(`[data-card-location="${name}"]`)
  const area = ((handCount && anchor?.querySelector('.ek-seat-count')) || anchor)?.getBoundingClientRect()
  const inset = 45
  return {
    x: Math.max(inset, Math.min(window.innerWidth - inset, area ? area.left + area.width / 2 : window.innerWidth / 2)),
    y: Math.max(inset, Math.min(window.innerHeight - inset, area ? area.top + area.height / 2 : window.innerHeight / 2)),
  }
}

export function useCardMotion(root: RefObject<HTMLElement | null>, batch: CardMotion[] | undefined,
  finishBatch: (batch: CardMotion[]) => void, sound: boolean, discard?: { top: Card | undefined; ready: boolean }) {
  const topDiscard = discard?.top
  const discardReady = discard?.ready
  const [active, setActive] = useState<{ batch: CardMotion[]; flights: Flight[] }>()
  const [displayedDiscard, setDisplayedDiscard] = useState(topDiscard)
  const serial = useRef(0)
  const sounds = useRef(new Set<HTMLAudioElement>())
  const soundEnabled = useRef(sound)
  const latestDiscard = useRef(topDiscard)
  useLayoutEffect(() => {
    latestDiscard.current = topDiscard
    if (batch || !discardReady) return
    const frame = requestAnimationFrame(() => setDisplayedDiscard(topDiscard))
    return () => cancelAnimationFrame(frame)
  }, [batch, discardReady, topDiscard])

  useLayoutEffect(() => {
    soundEnabled.current = sound
    const playing = sounds.current
    return () => {
      playing.forEach(clip => clip.pause())
      playing.clear()
    }
  }, [sound])

  useLayoutEffect(() => {
    const board = root.current
    const first = batch?.[0]
    if (!batch || !first || !board) return
    let timeout: number | undefined
    const frame = requestAnimationFrame(() => {
      const table = location(board, 'reveal')
      const discardWidth = board.querySelector<HTMLElement>('[data-card-location="discard"]')?.offsetWidth
      // Keep the reveal in view when the player has scrolled down to their hand.
      const center = { x: table.x, y: Math.max(window.innerHeight * .36, Math.min(table.y, window.innerHeight * .52)) }
      const flights = batch.map(step => {
        const start = step.from === 'reveal' ? center : location(board, step.from, step.cue === 'public-transfer')
        const end = step.to === 'reveal' ? center : location(board, step.to,
          step.cue === 'transfer' || step.cue === 'retrieve' || step.cue === 'public-transfer')
        const peakY = step.cue === 'transfer' && step.from === 'hand'
          ? Math.max(window.innerHeight * .36, Math.min(start.y - 100, center.y)) : center.y
        return {
          key: ++serial.current, step,
          position: {
            left: start.x, top: start.y,
            width: step.to === 'discard' ? discardWidth : undefined,
            '--ek-flight-x': `${end.x - start.x}px`, '--ek-flight-y': `${end.y - start.y}px`,
            '--ek-flight-duration': `${motionDuration(step)}ms`,
            '--ek-flight-delay': `${step.delayMs ?? 0}ms`,
            '--ek-peak-x': `${center.x - start.x}px`, '--ek-peak-y': `${peakY - start.y}px`,
          } as CSSProperties,
        }
      })
      setActive({ batch, flights })
      if (first.from === 'discard' && first.card) {
        const top = latestDiscard.current
        setDisplayedDiscard(current => current?.id === first.card?.id ? top : current)
      }
      if (soundEnabled.current) {
        const clip = new Audio(first.cue === 'exploded' ? explosionSound : cardSound)
        clip.volume = .42
        sounds.current.add(clip)
        const forget = () => sounds.current.delete(clip)
        clip.addEventListener('ended', forget, { once: true })
        void clip.play().catch(forget)
      }
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const holdsFace = first.cue === 'retrieve' || first.cue === 'transfer' || first.cue === 'receive'
      const last = batch.at(-1)
      const duration = reducedMotion && first.cue !== 'kitten'
        ? holdsFace ? EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS : 120
        : motionBatchDuration(batch) + (last?.to === 'discard' ? 250 : 0)
      // A discard normally lands on animationend. The timeout also handles disabled or canceled animations.
      timeout = window.setTimeout(() => {
        if (last?.to === 'discard' && last.card) setDisplayedDiscard(last.card)
        finishBatch(batch)
      }, duration)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [root, batch, finishBatch])

  function landDiscard(flight: Flight) {
    if (!batch || active?.batch !== batch || flight.step.to !== 'discard') return
    if (flight.step.card) setDisplayedDiscard(flight.step.card)
    setActive(current => current?.batch === batch
      ? { ...current, flights: current.flights.filter(move => move.key !== flight.key) }
      : current)
    if (flight.step === batch.at(-1)) finishBatch(batch)
  }

  return { flights: active?.batch === batch ? active?.flights : undefined, displayedDiscard, landDiscard }
}
