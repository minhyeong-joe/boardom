import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoupGameState, CoupHistoryEvent } from '../../../../shared/coup-game.mjs'
import cardSound from '../../assets/audio/card.mp3'
import coinSound from '../../assets/audio/coin.mp3'
import startSound from '../../assets/audio/ding.mp3'
import gameEndSound from '../../assets/audio/game-end.mp3'
import markerSound from '../../assets/audio/marker.mp3'
import selectSound from '../../assets/audio/select.mp3'
import turnSound from '../../assets/audio/turn-notification.wav'

const preferenceKey = 'coup-game-sound'

const sounds = {
  start: { source: startSound, volume: 0.28 },
  turn: { source: turnSound, volume: 0.25 },
  otherTurn: { source: selectSound, volume: 0.1 },
  response: { source: markerSound, volume: 0.14 },
  privateChoice: { source: selectSound, volume: 0.17 },
  selection: { source: selectSound, volume: 0.13 },
  declared: { source: selectSound, volume: 0.16 },
  challenged: { source: markerSound, volume: 0.21 },
  blocked: { source: cardSound, volume: 0.17 },
  conceded: { source: selectSound, volume: 0.18 },
  card: { source: cardSound, volume: 0.22 },
  coin: { source: coinSound, volume: 0.23 },
  end: { source: gameEndSound, volume: 0.3 },
}

function effectSound(event: CoupHistoryEvent) {
  switch (event.type) {
    case 'finished': return sounds.end
    case 'coins': return sounds.coin
    case 'revealed':
    case 'proved':
    case 'proof-replaced':
    case 'exchange-drawn':
    case 'exchange-returned': return sounds.card
  }
}

function eventSound(event: CoupHistoryEvent) {
  switch (event.type) {
    case 'declared': return sounds.declared
    case 'challenged': return sounds.challenged
    case 'blocked':
    case 'block-withdrawn': return sounds.blocked
    case 'conceded': return sounds.conceded
    default: return effectSound(event)
  }
}

export function useCoupFeedback(game: CoupGameState | null | undefined, connectionId: string | undefined, userId: string) {
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(preferenceKey) !== 'off')
  const soundOn = useRef(soundEnabled)
  const [feedback, setFeedback] = useState<{ matchId: string; connectionId: string; event: CoupHistoryEvent }>()
  const previous = useRef<{
    matchId?: string; decisionId?: number; eventId: number; phase?: CoupGameState['phase']; turn?: number; connectionId?: string
  }>(undefined)
  const audio = useRef<HTMLAudioElement>(null)
  const turnDelay = useRef<number>(undefined)
  const clearFeedback = useRef<number>(undefined)

  const play = useCallback(({ source, volume }: (typeof sounds)[keyof typeof sounds]) => {
    if (!soundOn.current) return
    audio.current?.pause()
    const clip = new Audio(source)
    audio.current = clip
    clip.volume = volume
    void clip.play().catch(() => {})
  }, [])

  useEffect(() => {
    const last = previous.current
    previous.current = {
      matchId: game?.matchId, decisionId: game?.decisionId, eventId: game?.history.at(-1)?.id ?? 0,
      phase: game?.phase, turn: game?.turn, connectionId,
    }
    if (!game || !connectionId || last?.connectionId !== connectionId) {
      window.clearTimeout(turnDelay.current)
      return
    }
    const ownTurn = game.phase === 'turn' && game.turnOwnerId === userId
    if (!ownTurn || game.timer?.expired) window.clearTimeout(turnDelay.current)

    if (last.matchId !== game.matchId) {
      if (soundEnabled && game.phase === 'turn' && game.turn === 1 && game.revision === 0) {
        play(sounds.start)
        if (ownTurn) turnDelay.current = window.setTimeout(() => play(sounds.turn), 650)
      }
      return
    }

    const turnStarted = game.phase === 'turn' && (last.turn !== game.turn || last.phase !== 'turn')
    if (soundEnabled && turnStarted && ownTurn) play(sounds.turn)
    if (document.hidden) return

    const visualEvent = game.history.findLast(entry => entry.id > last.eventId && effectSound(entry))
    if (visualEvent) {
      setFeedback({ matchId: game.matchId, connectionId, event: visualEvent })
      window.clearTimeout(clearFeedback.current)
      clearFeedback.current = window.setTimeout(() => setFeedback(undefined), 1400)
    }
    if (!soundEnabled || (turnStarted && ownTurn)) return
    const announced = game.history.findLast(entry => entry.id > last.eventId && entry.id === game.feedback?.eventId)
    const audible = game.history.findLast(entry => entry.id > last.eventId && eventSound(entry))
    const eventCue = (announced && eventSound(announced)) ?? (audible && eventSound(audible))
    if (eventCue) play(eventCue)
    else if (turnStarted) play(sounds.otherTurn)
    else if (game.choice && game.decisionId !== last.decisionId) {
      const phase = game.choice.phase
      play(phase === 'action-challenge' || phase === 'block-challenge' || phase === 'block'
        ? sounds.response : sounds.privateChoice)
    }
  }, [connectionId, game, play, soundEnabled, userId])

  useEffect(() => {
    if (!connectionId || !soundEnabled) {
      audio.current?.pause()
      window.clearTimeout(turnDelay.current)
    }
  }, [connectionId, soundEnabled])

  useEffect(() => {
    function hide() {
      if (document.hidden) audio.current?.pause()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.clearTimeout(clearFeedback.current)
      window.clearTimeout(turnDelay.current)
      audio.current?.pause()
    }
  }, [])

  function toggleSound() {
    const next = !soundOn.current
    soundOn.current = next
    if (!next) audio.current?.pause()
    localStorage.setItem(preferenceKey, next ? 'on' : 'off')
    setSoundEnabled(next)
  }

  function playSelection() {
    if (connectionId && !document.hidden) play(sounds.selection)
  }

  const cue = feedback?.connectionId === connectionId && feedback?.matchId === game?.matchId ? feedback?.event : undefined
  return { soundEnabled, toggleSound, playSelection, cue }
}
