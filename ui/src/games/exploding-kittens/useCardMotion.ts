import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import cardSound from '../../assets/audio/card.mp3'
import explosionSound from '../../assets/audio/explosion.wav'
import type { Card } from './cards'
import { motionDuration, type CardLocation, type CardMotion } from './cardMotion'

export type Flight = {
  key: number
  step: CardMotion
  position: CSSProperties
}

function location(root: HTMLElement, name: CardLocation, inset: number) {
  const area = root.querySelector(`[data-card-location="${name}"]`)?.getBoundingClientRect()
  return {
    x: Math.max(inset, Math.min(window.innerWidth - inset, area ? area.left + area.width / 2 : window.innerWidth / 2)),
    y: Math.max(inset, Math.min(window.innerHeight - inset, area ? area.top + area.height / 2 : window.innerHeight / 2)),
  }
}

export function useCardMotion(root: RefObject<HTMLElement | null>, steps: CardMotion[], topDiscard: Card | undefined, sound: boolean) {
  const [flight, setFlight] = useState<Flight>()
  const [settled, setSettled] = useState(steps)
  const [displayedDiscard, setDisplayedDiscard] = useState(topDiscard)
  const serial = useRef(0)
  const sounds = useRef(new Set<HTMLAudioElement>())
  const soundEnabled = useRef(sound)
  const lastDiscard = useRef(topDiscard)
  useLayoutEffect(() => { lastDiscard.current = topDiscard }, [topDiscard])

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
    if (!steps.length || !board) return
    let timeout: number
    function advance(index: number) {
      const step = steps[index]
      if (!step || !board) {
        setFlight(undefined)
        setDisplayedDiscard(lastDiscard.current)
        setSettled(steps)
        return
      }
      const duration = motionDuration(step)
      const start = location(board, step.from, 45)
      const end = location(board, step.to, 45)
      setFlight({
        key: ++serial.current, step,
        position: {
          left: start.x, top: start.y, '--ek-flight-x': `${end.x - start.x}px`,
          '--ek-flight-y': `${end.y - start.y}px`, '--ek-flight-duration': `${duration}ms`,
        } as CSSProperties,
      })
      if (soundEnabled.current && (step.cue !== 'deal' || index === 0)) {
        const clip = new Audio(step.cue === 'exploded' ? explosionSound : cardSound)
        clip.volume = .42
        sounds.current.add(clip)
        const forget = () => sounds.current.delete(clip)
        clip.addEventListener('ended', forget, { once: true })
        void clip.play().catch(forget)
      }
      timeout = window.setTimeout(() => {
        if (step.to === 'discard' && step.card) setDisplayedDiscard(step.card)
        advance(index + 1)
      }, duration)
    }
    const frame = requestAnimationFrame(() => advance(0))
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [root, steps])

  const busy = steps.length > 0 && settled !== steps
  return { flight: busy ? flight : undefined, busy, displayedDiscard: busy ? displayedDiscard : topDiscard }
}
