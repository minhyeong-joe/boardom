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
      if (!event.transferred) return []
      const involved = userId && (event.targetId === userId || event.actorId === userId)
      const card = involved ? privateEventCard(game, event.id) : undefined
      const other = involved && game.seats.find(seat => seat.userId === (event.targetId === userId ? event.actorId : event.targetId))
      if (!card || !other) return [{ from: seat(event.targetId), to: from, cue: 'public-transfer' }]
      return userId === event.targetId
        ? [{ from: 'hand', to: from, card: cardFace(card), cue: 'transfer', playerName: other.displayName }]
        : [{ from: 'reveal', to: 'hand', card: cardFace(card), cue: 'receive', playerName: other.displayName }]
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

function feedbackCursor(game: ExplodingKittensGameState, latestId: number) {
  const beat = game.feedback?.beat
  if (beat === 'deal') return 0
  if (beat !== 'transfer' && beat !== 'retrieve' && beat !== 'reveal') return latestId
  const type = beat === 'reveal' ? 'kitten' : beat
  const event = game.history.findLast(event => event.type === type)
  return event ? event.id - 1 : latestId
}

function isHandReveal(move: CardMotion) {
  return move.cue === 'transfer' || move.cue === 'receive' || (move.cue === 'retrieve' && move.to === 'hand')
}

function isTransferBatch([move]: CardMotion[]) {
  return move.cue === 'transfer' || move.cue === 'receive' || move.cue === 'public-transfer'
}

export function useMatchEvents(game: ExplodingKittensGameState, userId: string | undefined, stream: string | undefined, sound: boolean) {
  const initial = game.history.at(-1)?.id ?? 0
  const cursor = useRef({ stream, userId, id: feedbackCursor(game, initial) })
  const [queue, setQueue] = useState<{ stream: string; userId?: string; through: number; batches: CardMotion[][] }>()
  const [drawHighlight, setDrawHighlight] = useState<{ stream: string; cardId: string }>()
  const [recentTarget, setRecentTarget] = useState<{ stream: string; userId: string }>()
  const highlightTimer = useRef<number>(undefined)
  const targetTimer = useRef<number>(undefined)
  const finishBatch = useCallback((batch: CardMotion[]) => {
    setQueue(current => current && { ...current, batches: current.batches.filter(pending => pending !== batch) })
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
  useEffect(() => () => window.clearTimeout(targetTimer.current), [stream])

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
      const reset = cursor.current.stream !== stream || cursor.current.userId !== userId
      if (!stream) {
        cursor.current = { stream, userId, id: initial }
        setQueue(undefined)
        setDrawHighlight(undefined)
        setRecentTarget(undefined)
        return
      }
      const after = reset ? feedbackCursor(game, initial) : cursor.current.id
      const fresh = game.history.filter(item => item.id > after)
      cursor.current = { stream, userId, id: initial }
      const next = fresh.map(item => motionsFor(item, game, userId)).filter(moves => moves.length)
      if (reset) setDrawHighlight(undefined)
      const resolvedTarget = fresh.findLast(event => event.type === 'attack' || event.type === 'transfer')?.targetId
      if (resolvedTarget) {
        setRecentTarget({ stream, userId: resolvedTarget })
        window.clearTimeout(targetTimer.current)
        targetTimer.current = window.setTimeout(() => setRecentTarget(undefined), 2000)
      }
      setQueue(current => ({
        stream, userId, through: initial,
        batches: [...(reset ? [] : current?.batches ?? []), ...next],
      }))
    })
    return () => cancelAnimationFrame(frame)
  }, [game, initial, stream, userId])

  const current = stream && queue?.stream === stream && queue.userId === userId ? queue : undefined
  const batch = current?.batches.find(moves => !isTransferBatch(moves))
  const transferBatch = current?.batches.find(isTransferBatch)
  const handReveal = current?.batches.flat().find(isHandReveal)
  const discardReady = !stream || current?.through === initial
  return {
    batch, transferBatch, handReveal, discardReady, finishBatch,
    drawnCardId: drawHighlight?.stream === stream ? drawHighlight?.cardId : undefined,
    recentTargetId: recentTarget?.stream === stream ? recentTarget?.userId : undefined,
  }
}
