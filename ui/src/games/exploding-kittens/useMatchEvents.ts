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
      return game.seats.map((member, index) => ({ from: 'draw', to: seat(member.userId), cue: 'deal', delayMs: index * 40 }))
    case 'play':
      return event.play?.cards.map((card, index) => ({
        from: seat(event.play?.actorId), to: 'discard', card: cardFace(card), delayMs: index * 230,
      })) ?? []
    case 'draw': {
      const card = userId && event.actorId === userId ? privateEventCard(game, event.id) : undefined
      return [{ from: 'draw', to: from, card: card ? cardFace(card) : undefined, cue: card ? 'drawn' : undefined }]
    }
    case 'transfer': {
      if (!event.transferred || !userId || (event.targetId !== userId && event.actorId !== userId)) return []
      const card = privateEventCard(game, event.id)
      const other = game.seats.find(seat => seat.userId === (event.targetId === userId ? event.actorId : event.targetId))
      return card && other ? [{ from: seat(event.targetId), to: from, card: cardFace(card), cue: 'transfer', playerName: other.displayName }] : []
    }
    case 'nope':
    case 'yup': return [{ from, to: 'discard', card: art }]
    case 'retrieve': {
      const player = game.seats.find(seat => seat.userId === event.actorId)
      return art && art.kind !== 'kitten' && player ? [{ from: 'discard', to: from, card: art, cue: 'retrieve', playerName: player.displayName }] : []
    }
    case 'kitten': return [{ from: event.source === 'discard' ? 'discard' : 'draw', to: 'reveal', card: art, cue: 'kitten' }]
    case 'defuse': return [{ from, to: 'discard', card: art, cue: 'defused' }]
    case 'insert': {
      const kitten = game.history.findLast(item => item.id < event.id && item.type === 'kitten')?.card
      return [{ from: 'reveal', to: 'draw', card: kitten && cardFace(kitten), cue: 'insert' }]
    }
    case 'explode': return [{ from: 'reveal', to: 'discard', card: event.cards?.[0] ? cardFace(event.cards[0]) : undefined, cue: 'exploded' }]
    default: return []
  }
}

export function useMatchEvents(game: ExplodingKittensGameState, userId: string | undefined, stream: string | undefined, sound: boolean) {
  const initial = game.history.at(-1)?.id ?? 0
  const beat = game.feedback?.beat
  const cursor = useRef({ stream, userId, id: beat === 'deal' ? 0 : beat === 'retrieve' || beat === 'reveal' ? initial - 1 : initial })
  const [queue, setQueue] = useState<{ stream: string; userId?: string; batches: CardMotion[][] }>()
  const [drawHighlight, setDrawHighlight] = useState<{ stream: string; cardId: string }>()
  const highlightTimer = useRef<number>(undefined)
  const finishBatch = useCallback((batch: CardMotion[]) => {
    setQueue(current => current?.batches[0] === batch ? { ...current, batches: current.batches.slice(1) } : current)
    const card = batch.find(move => move.cue === 'drawn')?.card
    if (stream && card) {
      setDrawHighlight({ stream, cardId: card.id })
      window.clearTimeout(highlightTimer.current)
      highlightTimer.current = window.setTimeout(() => setDrawHighlight(undefined), 1000)
    }
  }, [stream])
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
      if (!stream || cursor.current.stream !== stream || cursor.current.userId !== userId) {
        cursor.current = { stream, userId, id: initial }
        setQueue(undefined)
        setDrawHighlight(undefined)
        return
      }
      const fresh = game.history.filter(item => item.id > cursor.current.id)
      cursor.current.id = initial
      const next = fresh.map(item => motionsFor(item, game, userId)).filter(moves => moves.length)
      if (next.length) setQueue(current => ({ stream, userId, batches: [...(current?.batches ?? []), ...next] }))
    })
    return () => cancelAnimationFrame(frame)
  }, [game, initial, stream, userId])

  const batch = stream && queue?.stream === stream && queue.userId === userId ? queue.batches[0] : undefined
  return { batch, finishBatch, drawnCardId: drawHighlight?.stream === stream ? drawHighlight?.cardId : undefined }
}
