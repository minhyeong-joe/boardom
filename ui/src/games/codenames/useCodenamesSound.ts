import { useCallback, useEffect, useRef, useState } from 'react'
import type { CodenamesGameView } from '../../../../shared/codenames-game.mjs'
import card from '../../assets/audio/card.mp3'
import ding from '../../assets/audio/ding.mp3'
import error from '../../assets/audio/error.mp3'
import gameEnd from '../../assets/audio/game-end.mp3'
import marker from '../../assets/audio/marker.mp3'
import select from '../../assets/audio/select.mp3'

const soundKey = 'codenames-game-sound'

export function useCodenamesSound(game: CodenamesGameView | undefined, socketId: string | undefined, userId: string, visible: boolean) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(soundKey) !== 'off')
  const soundOn = useRef(enabled)
  const audio = useRef<HTMLAudioElement>(null)
  const clips = useRef(new Map<string, HTMLAudioElement>())
  const previous = useRef<{ game?: CodenamesGameView; socketId?: string }>(null)

  const getClip = useCallback((source: string) => {
    const existing = clips.current.get(source)
    if (existing) return existing
    const clip = new Audio(source)
    clip.preload = 'auto'
    clip.volume = 0.35
    clips.current.set(source, clip)
    return clip
  }, [])

  const play = useCallback((source: string) => {
    if (!soundOn.current || document.hidden) return
    const clip = getClip(source)
    if (audio.current !== clip) audio.current?.pause()
    audio.current = clip
    clip.currentTime = 0
    void clip.play().catch(() => {})
  }, [getClip])

  function toggle() {
    const next = !soundOn.current
    soundOn.current = next
    setEnabled(next)
    localStorage.setItem(soundKey, next ? 'on' : 'off')
    if (next) play(select)
    else audio.current?.pause()
  }

  useEffect(() => () => audio.current?.pause(), [])
  useEffect(() => {
    if (enabled) [ding, error, gameEnd].forEach(getClip)
  }, [enabled, getClip])
  useEffect(() => {
    if (!visible) audio.current?.pause()
  }, [visible])

  useEffect(() => {
    const prior = previous.current
    previous.current = { game, socketId }
    if (!visible || !game || !socketId || prior?.socketId !== socketId) return
    const before = prior.game
    if (!before || before.matchId !== game.matchId) {
      if (game.revision === 1) play(marker)
      return
    }
    if (before.revision === game.revision) return
    const reveal = game.history.slice(before.history.length).findLast((entry) => entry.type === 'reveal')
    const turn = reveal && game.history.findLast((entry) => entry.type === 'turn' && entry.turnNumber === reveal.turnNumber)
    if (game.phase === 'game-over' && before.phase !== 'game-over') play(gameEnd)
    else if (reveal) {
      if (turn?.type === 'turn' && reveal.identity !== turn.team) play(error)
      else play(game.terminalReveal ? ding : card)
    }
    else if (game.phase !== before.phase && (game.phase === 'resolving' || game.phase === 'automated-turn')) play(marker)
    else if (game.clue && before.clue?.word !== game.clue.word) play(ding)
    else if (before.turnNumber !== game.turnNumber) play(marker)
    else if (game.phase === 'voting' && before.roundId === game.roundId) {
      const oldVote = before.votes.find((vote) => vote.userId === userId)
      const vote = game.votes.find((entry) => entry.userId === userId)
      const movedMarker = game.votes.some(({ userId: voterId, choice }) => {
        if (!choice) return false
        const previousChoice = before.votes.find((entry) => entry.userId === voterId)?.choice
        return choice.type !== previousChoice?.type ||
          (choice.type === 'tile' && previousChoice.type === 'tile' && choice.tileId !== previousChoice.tileId)
      })
      if (movedMarker) play(marker)
      else if (vote?.confirmed && !oldVote?.confirmed) play(ding)
    }
  }, [game, play, socketId, userId, visible])

  return { enabled, toggle }
}
