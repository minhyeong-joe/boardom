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

function location(root: HTMLElement, name: CardLocation, handCount = false) {
  const anchor = root.querySelector(`[data-card-location="${name}"]`)
  const area = ((handCount && anchor?.querySelector('.ek-seat-count')) || anchor)?.getBoundingClientRect()
  const inset = 45
  return {
    x: Math.max(inset, Math.min(window.innerWidth - inset, area ? area.left + area.width / 2 : window.innerWidth / 2)),
    y: Math.max(inset, Math.min(window.innerHeight - inset, area ? area.top + area.height / 2 : window.innerHeight / 2)),
  }
}

export function useCardMotion(root: RefObject<HTMLElement | null>, step: CardMotion | undefined, finishStep: (step: CardMotion) => void, topDiscard: Card | undefined, sound: boolean) {
  const [flight, setFlight] = useState<Flight>()
  const [displayedDiscard, setDisplayedDiscard] = useState(topDiscard)
  const serial = useRef(0)
  const lastCue = useRef<CardMotion['cue']>(undefined)
  const sounds = useRef(new Set<HTMLAudioElement>())
  const soundEnabled = useRef(sound)
  useLayoutEffect(() => {
    if (step) return
    const frame = requestAnimationFrame(() => setDisplayedDiscard(topDiscard))
    return () => cancelAnimationFrame(frame)
  }, [step, topDiscard])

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
    if (!step || !board) return
    let timeout: number
    const frame = requestAnimationFrame(() => {
      const duration = motionDuration(step)
      const start = location(board, step.from)
      const end = location(board, step.to, step.cue === 'taken')
      const peakX = window.innerWidth / 2
      const peakY = Math.max(window.innerHeight * .37, Math.min(start.y - 100, window.innerHeight * .47))
      setFlight({
        key: ++serial.current, step,
        position: {
          left: start.x, top: start.y,
          '--ek-flight-x': `${end.x - start.x}px`, '--ek-flight-y': `${end.y - start.y}px`,
          '--ek-flight-duration': `${duration}ms`,
          '--ek-peak-x': `${peakX - start.x}px`, '--ek-peak-y': `${peakY - start.y}px`,
        } as CSSProperties,
      })
      if (soundEnabled.current && (step.cue !== 'deal' || lastCue.current !== 'deal')) {
        const clip = new Audio(step.cue === 'exploded' ? explosionSound : cardSound)
        clip.volume = .42
        sounds.current.add(clip)
        const forget = () => sounds.current.delete(clip)
        clip.addEventListener('ended', forget, { once: true })
        void clip.play().catch(forget)
      }
      lastCue.current = step.cue
      timeout = window.setTimeout(() => {
        if (step.to === 'discard' && step.card) setDisplayedDiscard(step.card)
        finishStep(step)
      }, duration)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [root, step, finishStep])

  return { flight: step && flight?.step === step ? flight : undefined, displayedDiscard: step ? displayedDiscard : topDiscard }
}
