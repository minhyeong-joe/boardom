import { useCallback, useEffect, useRef, useState } from 'react'
import type { ExplodingKittensGameState, ExplodingKittensHistoryEvent } from '../../../../shared/exploding-kittens-game.mjs'
import gameEndSound from '../../assets/audio/game-end.mp3'
import { cardFace, privateEventCard } from './cards'
import type { CardLocation, CardMotion } from './cardMotion'

function motionsFor(event: ExplodingKittensHistoryEvent, game: ExplodingKittensGameState, userId?: string): CardMotion[] {
  const seat = (id?: string): CardLocation => id && id === userId ? 'hand' : `seat-${game.seats.findIndex(seat => seat.userId === id)}`
  const from = seat(event.actorId)
  const art = event.card ? cardFace(event.card) : undefined
  switch (event.type) {
    case 'deal':
      return game.seats.map(member => ({ from: 'draw', to: seat(member.userId), cue: 'deal' }))
    case 'play':
      return event.play?.cards.map(card => ({ from: seat(event.play?.actorId), to: 'discard', card: cardFace(card) })) ?? []
    case 'draw': {
      const card = privateEventCard(game, event.id)
      return [{ from: 'draw', to: from, card: card ? cardFace(card) : undefined }]
    }
    case 'transfer': {
      if (!event.transferred) return []
      const isGiver = userId && event.targetId === userId
      const card = isGiver || (userId && event.actorId === userId) ? privateEventCard(game, event.id) : undefined
      const face = card && cardFace(card)
      const recipient = game.seats.find(seat => seat.userId === event.actorId)
      if (isGiver && face && recipient) return [{ from: 'hand', to: from, card: face, cue: 'taken', recipientName: recipient.displayName }]
      return [{ from: seat(event.targetId), to: from, card: face }]
    }
    case 'nope':
    case 'yup': return [{ from, to: 'discard', card: art }]
    case 'retrieve': return art?.kind === 'kitten' ? [] : [{ from: 'discard', to: from, card: art }]
    case 'kitten': return [{ from: event.source === 'discard' ? 'discard' : 'draw', to: 'reveal', card: art, cue: 'kitten' }]
    case 'defuse': return [{ from, to: 'discard', card: art, cue: 'defused' }]
    case 'insert': return [{ from, to: 'draw' }]
    case 'explode': return [{ from: 'reveal', to: 'discard', card: event.cards?.[0] ? cardFace(event.cards[0]) : undefined, cue: 'exploded' }]
    default: return []
  }
}

export function useMatchEvents(game: ExplodingKittensGameState, userId: string | undefined, stream: string | undefined, sound: boolean) {
  const initial = game.history.at(-1)?.id ?? 0
  const cursor = useRef({ stream, id: game.feedback?.beat === 'deal' ? 0 : initial })
  const [steps, setSteps] = useState<CardMotion[]>([])
  const finishStep = useCallback((step: CardMotion) => {
    setSteps(current => current[0] === step ? current.slice(1) : current)
  }, [])
  const [drawHighlight, setDrawHighlight] = useState<{ stream: string; cardId: string }>()
  const highlightTimer = useRef<number>(undefined)
  const finished = game.result !== null
  const previousResult = useRef({ stream, finished })
  const endClip = useRef<HTMLAudioElement>(null)

  useEffect(() => () => window.clearTimeout(highlightTimer.current), [stream])

  useEffect(() => () => {
    endClip.current?.pause()
    endClip.current = null
  }, [stream, sound])

  useEffect(() => {
    const previous = previousResult.current
    previousResult.current = { stream, finished }
    if (!stream || previous.stream !== stream || previous.finished || !finished || !sound) return
    const clip = new Audio(gameEndSound)
    endClip.current = clip
    clip.volume = 0.3
    void clip.play().catch(() => {})
  }, [stream, finished, sound])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!stream || cursor.current.stream !== stream) {
        cursor.current = { stream, id: initial }
        setSteps([])
        setDrawHighlight(undefined)
        return
      }
      const fresh = game.history.filter(item => item.id > cursor.current.id)
      cursor.current.id = initial
      const next = fresh.flatMap(item => motionsFor(item, game, userId))
      if (next.length) setSteps(current => [...current, ...next])
      const draw = fresh.findLast(event => event.type === 'draw' && event.actorId === userId)
      const card = draw && privateEventCard(game, draw.id)
      if (card) {
        setDrawHighlight({ stream, cardId: card.id })
        window.clearTimeout(highlightTimer.current)
        highlightTimer.current = window.setTimeout(() => setDrawHighlight(undefined), 1000)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [game, initial, stream, userId])

  return { step: steps[0], finishStep, drawnCardId: drawHighlight?.stream === stream ? drawHighlight?.cardId : undefined }
}
