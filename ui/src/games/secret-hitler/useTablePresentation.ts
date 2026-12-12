import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  SECRET_HITLER_EXECUTIVE_FEEDBACK_MS, SECRET_HITLER_ROUND_FEEDBACK_MS,
  type SecretHitlerGameView, type SecretHitlerHistoryEntry,
} from '../../../../shared/secret-hitler-game.mjs'
import card from '../../assets/audio/card.mp3'
import ding from '../../assets/audio/ding.mp3'
import gameEnd from '../../assets/audio/game-end.mp3'
import gunshot from '../../assets/audio/gunshot.wav'
import marker from '../../assets/audio/marker.mp3'
import select from '../../assets/audio/select.mp3'
import turnNotification from '../../assets/audio/turn-notification.wav'

const soundKey = 'secret-hitler-game-sound'
const motion = '(prefers-reduced-motion: reduce)'
const cueLeadMs = 150
const cues: Partial<Record<SecretHitlerHistoryEntry['type'], { duration: number; sound?: string }>> = {
  nomination: { duration: 380, sound: marker },
  candidate: { duration: 360, sound: marker },
  election: { duration: SECRET_HITLER_ROUND_FEEDBACK_MS.election - cueLeadMs, sound: card },
  tracker: { duration: 490, sound: marker },
  'policy-deal': { duration: 500, sound: card },
  'policy-handoff': { duration: SECRET_HITLER_ROUND_FEEDBACK_MS['policy-handoff'] - cueLeadMs, sound: card },
  'deck-replenished': { duration: 460, sound: card },
  policy: { duration: SECRET_HITLER_ROUND_FEEDBACK_MS.policy - cueLeadMs, sound: ding },
  'power-earned': { duration: 580, sound: marker },
  'power-used': { duration: 650, sound: card },
  'veto-request': { duration: SECRET_HITLER_ROUND_FEEDBACK_MS['veto-request'] - cueLeadMs, sound: marker },
  'veto-response': { duration: SECRET_HITLER_ROUND_FEEDBACK_MS['veto-response'] - cueLeadMs, sound: card },
  end: { duration: 1050, sound: gameEnd },
}

export function useTablePresentation(game: SecretHitlerGameView | null | undefined, connectionId: string | undefined, visible: boolean) {
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(soundKey) !== 'off')
  const [cue, setCue] = useState<SecretHitlerHistoryEntry>()
  const clip = useRef<HTMLAudioElement | null>(null)
  const turnClip = useRef<HTMLAudioElement | null>(null)
  const notifiedDecision = useRef<string | undefined>(undefined)
  const soundOn = useRef(soundEnabled)
  const previous = useRef<{ id: number; matchId: string; revision: number; connectionId?: string; visible: boolean } | null>(null)
  const queue = useRef<SecretHitlerHistoryEntry[]>([])
  const timer = useRef<number | undefined>(undefined)
  const decisionKey = game?.private?.decision ? `${game.matchId}:${game.decisionId}` : undefined

  const play = useCallback((source: string) => {
    if (!soundOn.current || document.hidden) return
    const audio = clip.current ??= new Audio()
    if (audio.getAttribute('src') !== source) audio.src = source
    // Stretch the 1.12-second shot to match the 1.5-second impact.
    audio.playbackRate = source === gunshot ? .75 : 1
    audio.volume = 0.38
    audio.currentTime = 0
    void audio.play().catch(() => {})
  }, [])

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    queue.current = []
    clip.current?.pause()
    turnClip.current?.pause()
  }, [])

  const toggleSound = () => {
    soundOn.current = !soundOn.current
    setSoundEnabled(soundOn.current)
    localStorage.setItem(soundKey, soundOn.current ? 'on' : 'off')
    if (soundOn.current) play(select)
    else {
      clip.current?.pause()
      turnClip.current?.pause()
    }
  }

  useEffect(() => {
    function onVisibility() {
      if (!document.hidden) return
      cancel()
      setCue(undefined)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancel()
    }
  }, [cancel])

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = game ? { id: game.history.at(-1)?.id ?? 0, matchId: game.matchId, revision: game.revision, connectionId, visible } : null
    const timedCue = game?.phase === 'executive-feedback'
      ? game.history.findLast((entry) => entry.id > (last?.id ?? 0) && entry.type === 'power-used')
      : game?.phase === 'round-feedback'
        ? game.history.findLast((entry) => entry.id > (last?.id ?? 0) && Object.hasOwn(SECRET_HITLER_ROUND_FEEDBACK_MS, entry.type))
        : undefined
    if (!game || !last || game.matchId !== last.matchId || !visible || !last.visible || !connectionId || last.connectionId !== connectionId || document.hidden ||
        (!timedCue && game.revision > last.revision + 1)) {
      cancel()
      setCue(undefined)
      return
    }
    // Give the current feedback window priority over older cues.
    if (timedCue) cancel()
    const entries = timedCue ? [timedCue] : game.history.filter((entry) => entry.id > last.id && cues[entry.type])
    if (!entries.length) return
    const reducedMotion = window.matchMedia(motion).matches
    queue.current = [...queue.current, ...entries].slice(-6)
    if (timer.current !== undefined) return

    function advance() {
      timer.current = undefined
      const next = queue.current.shift()
      const effect = next && cues[next.type]
      setCue(next)
      if (!effect) return
      const sound = next?.type === 'power-used' && next.power === 'execution' ? gunshot : effect.sound
      if (sound) play(sound)
      const duration = next?.type === 'power-used' ? SECRET_HITLER_EXECUTIVE_FEEDBACK_MS[next.power] - cueLeadMs
        : reducedMotion ? Math.min(460, effect.duration) : effect.duration
      timer.current = window.setTimeout(advance, duration)
    }
    advance()
  }, [cancel, connectionId, game, play, visible])

  useEffect(() => {
    if (!decisionKey || !visible || !soundEnabled || notifiedDecision.current === decisionKey) return
    let pending: number
    const deadline = performance.now() + 900
    function notify() {
      const currentClip = clip.current
      if (currentClip && !currentClip.paused && !currentClip.ended && performance.now() < deadline) {
        pending = window.setTimeout(notify, 50)
        return
      }
      notifiedDecision.current = decisionKey
      if (!soundOn.current || document.hidden) return
      const audio = turnClip.current ??= new Audio(turnNotification)
      audio.volume = .38
      audio.currentTime = 0
      void audio.play().catch(() => {})
    }
    pending = window.setTimeout(notify, 0)
    return () => {
      window.clearTimeout(pending)
      turnClip.current?.pause()
    }
  }, [decisionKey, soundEnabled, visible])

  function selectSound() {
    if (game?.phase !== 'executive-feedback' && game?.phase !== 'round-feedback') play(select)
  }

  return { cue: visible ? cue : undefined, soundEnabled, toggleSound, selectSound }
}
