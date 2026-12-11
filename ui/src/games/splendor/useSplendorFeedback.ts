import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SplendorCard, SplendorGameState, SplendorHistoryEntry, SplendorNobleTile } from '../../../../shared/splendor-game.mjs'
import { SPLENDOR_GEMS, type SplendorTier, type SplendorToken } from '../../../../shared/splendor-room.mjs'
import turnNotification from '../../assets/audio/turn-notification.wav'
import { valeAudio } from '../vale-of-eternity/data/audio'

type Piece =
  | { type: 'gem'; gem: SplendorToken }
  | { type: 'card'; card: SplendorCard }
  | { type: 'back'; tier: SplendorTier }
  | { type: 'noble'; noble: SplendorNobleTile }

type Move = { piece: Piece; from: string[]; to: string[] }

export type SplendorFlight = {
  piece: Piece
  from: DOMRect
  to: DOMRect
  delay: number
}

type Anchor = { element: HTMLElement; bounds: DOMRect }
type Anchors = Map<string, Anchor>
type Transition = { before: SplendorGameState; after: SplendorGameState; anchors?: Anchors }

const soundKey = 'splendor-game-sound'
const soundVolume = 0.4
const playbackCheckMs = 50
const motionQuery = '(prefers-reduced-motion: reduce)'

function readAnchors(board: HTMLElement): Anchors {
  return new Map(Array.from(board.querySelectorAll<HTMLElement>('[data-splendor-motion]'), (element) =>
    [element.dataset.splendorMotion!, { element, bounds: element.getBoundingClientRect() }],
  ))
}

function onScreen({ left, right, top, bottom }: DOMRect) {
  return right > 0 && left < window.innerWidth && bottom > 0 && top < window.innerHeight
}

function findAnchor(anchors: Anchors, keys: string[]) {
  let fallback: Anchor | undefined
  for (const key of keys) {
    const anchor = anchors.get(key)
    if (!anchor?.bounds.width || !anchor.bounds.height) continue
    if (onScreen(anchor.bounds)) return anchor
    fallback ??= anchor
  }
  return fallback
}

function movesFor(entry: SplendorHistoryEntry, before: SplendorGameState, after: SplendorGameState): Move[] {
  const moves: Move[] = []
  const playerId = entry.userId
  const player = `player:${playerId}`

  if (entry.type === 'purchase-card') {
    const { card } = entry
    moves.push({
      piece: { type: 'card', card },
      from: entry.source === 'market' ? [`market:${card.id}`] : [`owned-reservation:${playerId}:${card.id}`, `reservations:${playerId}`, player],
      to: [`owned-development:${playerId}:${card.id}`, `developments:${playerId}`, player],
    })
  }
  if (entry.type === 'reserve-card') {
    const reservations = [`reservations:${playerId}`, player]
    const ownedCard = after.you?.userId === playerId ? after.you.reservedCards.at(-1) : undefined
    if (ownedCard) reservations.unshift(`owned-reservation:${playerId}:${ownedCard.id}`)
    moves.push(entry.source === 'market'
      ? {
        piece: { type: 'card', card: entry.card },
        from: [`market:${entry.card.id}`],
        to: reservations,
      }
      : {
        // A blind draw uses the deck back on every client, including the owner.
        piece: { type: 'back', tier: entry.tier },
        from: [`deck:${entry.tier}`],
        to: reservations,
      })
  }
  if ((entry.type === 'purchase-card' || entry.type === 'reserve-card') && entry.source === 'market') {
    const { card } = entry
    const slot = before.market[card.tier].findIndex((previous) => previous?.id === card.id)
    const replacement = after.market[card.tier][slot]
    if (replacement) moves.push({
      piece: { type: 'back', tier: card.tier },
      from: [`deck:${card.tier}`],
      to: [`market:${replacement.id}`],
    })
  }

  const tokens = entry.type === 'take-tokens' || entry.type === 'return-tokens' ? entry.tokens
    : entry.type === 'purchase-card' ? entry.payment
      : entry.type === 'reserve-card' ? { gold: entry.gold } : null
  const towardPlayer = entry.type === 'take-tokens' || entry.type === 'reserve-card'
  if (tokens) {
    for (const gem of SPLENDOR_GEMS) {
      if (!tokens[gem]) continue
      const supply = [`supply:${gem}`]
      const inventory = [`owned-gem:${playerId}:${gem}`, `player-gem:${playerId}:${gem}`]
      moves.push({ piece: { type: 'gem', gem }, from: towardPlayer ? supply : inventory, to: towardPlayer ? inventory : supply })
    }
  }
  if (entry.claimedNoble) {
    const noble = entry.claimedNoble
    moves.push({
      piece: { type: 'noble', noble },
      from: [`board-noble:${noble.id}`],
      to: [`owned-noble:${playerId}:${noble.id}`, `nobles:${playerId}`, player],
    })
  }
  return moves
}

function cueFor(entry: SplendorHistoryEntry) {
  if (entry.claimedNoble) return valeAudio.ding
  if (entry.type === 'purchase-card' || entry.type === 'reserve-card') return valeAudio.card
  if (entry.type === 'take-tokens' || entry.type === 'return-tokens') return valeAudio.coin
  return valeAudio.marker
}

export function useSplendorFeedback(game: SplendorGameState | null, socketId: string | undefined, visible: boolean, endedMatchId?: string) {
  const board = useRef<HTMLElement>(null)
  const committed = useRef<{ game: SplendorGameState; socketId?: string }>(null)
  const pending = useRef<Transition>(null)
  const [flights, setFlights] = useState<{ game: SplendorGameState; pieces: SplendorFlight[] }>()
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(soundKey) !== 'off')
  const soundOn = useRef(soundEnabled)
  const clip = useRef<HTMLAudioElement>(null)
  const turnClip = useRef<HTMLAudioElement>(null)
  const lastTurn = useRef<string | null>(null)
  const lastEnding = useRef<string>(undefined)
  const turnKey = game?.you?.turnOptions ? `${game.matchId}:${game.turnNumber}` : null

  const play = useCallback((source: string) => {
    if (!soundOn.current || document.hidden) return
    turnClip.current?.pause()
    const audio = clip.current ??= new Audio()
    if (audio.getAttribute('src') !== source) audio.src = source
    audio.volume = soundVolume
    audio.currentTime = 0
    void audio.play().catch(() => {})
  }, [])

  function toggleSound() {
    const enabled = !soundOn.current
    soundOn.current = enabled
    setSoundEnabled(enabled)
    localStorage.setItem(soundKey, enabled ? 'on' : 'off')
    if (!enabled) {
      clip.current?.pause()
      turnClip.current?.pause()
    }
  }

  useEffect(() => () => clip.current?.pause(), [])

  useEffect(() => {
    if (!visible) clip.current?.pause()
  }, [visible])

  useEffect(() => {
    if (!endedMatchId || lastEnding.current === endedMatchId) return
    lastEnding.current = endedMatchId
    if (visible) play(valeAudio.gameEnd)
  }, [endedMatchId, play, visible])

  useEffect(() => {
    if (!turnKey || !visible || !soundEnabled || endedMatchId) {
      lastTurn.current = turnKey
      return
    }
    if (lastTurn.current === turnKey) return

    let timer: number
    const notification = turnClip.current ??= new Audio(turnNotification)
    function playWhenQuiet() {
      const action = clip.current
      if (action && !action.paused && !action.ended) {
        timer = window.setTimeout(playWhenQuiet, playbackCheckMs)
        return
      }
      if (!soundOn.current) return
      lastTurn.current = turnKey
      notification.volume = soundVolume
      notification.currentTime = 0
      void notification.play().catch(() => {})
    }
    // The action effect starts in the layout effect for this same state update.
    timer = window.setTimeout(playWhenQuiet, 0)
    return () => {
      window.clearTimeout(timer)
      notification.pause()
    }
  }, [endedMatchId, soundEnabled, turnKey, visible])

  const capture = useCallback((incoming: SplendorGameState, connectionId: string) => {
    const previous = committed.current
    const scope = board.current
    if (!previous || !scope || previous.socketId !== connectionId ||
      previous.game.matchId !== incoming.matchId || previous.game.revision + 1 !== incoming.revision) return
    pending.current = {
      before: previous.game,
      after: incoming,
      anchors: window.matchMedia(motionQuery).matches || document.hidden ? undefined : readAnchors(scope),
    }
  }, [])

  useLayoutEffect(() => {
    committed.current = game ? { game, socketId } : null
    const transition = pending.current
    pending.current = null
    const scope = board.current
    const entry = game?.history.at(-1)
    if (!visible || document.hidden || !scope || !game || entry?.revision !== game.revision ||
      transition?.after !== game || game.phase === 'finished') {
      setFlights(undefined)
      return
    }

    play(cueFor(entry))
    if (!transition.anchors || window.matchMedia(motionQuery).matches) return

    const anchors = readAnchors(scope)
    const pieces: SplendorFlight[] = []
    const pulses = new Map<HTMLElement, number>()
    const moves = movesFor(entry, transition.before, game)
    const acquisition = game.history.at(-2)
    if (entry.type === 'return-tokens' && acquisition?.type === 'reserve-card' &&
      acquisition.revision === transition.before.revision &&
      transition.before.history.at(-1)?.revision !== acquisition.revision) {
      moves.push(...movesFor({ ...acquisition, gold: 0 }, transition.before, game))
    }
    for (const move of moves) {
      const from = findAnchor(transition.anchors, move.from)
      const to = findAnchor(anchors, move.to)
      if (!to) continue
      const landingVisible = onScreen(to.bounds)
      const traveling = from && (onScreen(from.bounds) || landingVisible)
      const delay = Math.min(pieces.length, 6) * 48
      if (traveling) pieces.push({ piece: move.piece, from: from.bounds, to: to.bounds, delay })
      if (landingVisible) pulses.set(to.element, traveling ? delay + 350 : 0)
    }
    if (game.activePlayerId && game.activePlayerId !== transition.before.activePlayerId) {
      const badge = findAnchor(anchors, [`turn:${game.activePlayerId}`])
      if (badge && onScreen(badge.bounds)) pulses.set(badge.element, 180)
    }
    const animations = Array.from(pulses, ([target, delay]) => target.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { delay, duration: 210, easing: 'ease-out' },
    ))
    const frame = window.requestAnimationFrame(() => setFlights(pieces.length ? { game, pieces } : undefined))
    const clear = window.setTimeout(() => setFlights(undefined), 820)
    return () => {
      window.clearTimeout(clear)
      window.cancelAnimationFrame(frame)
      animations.forEach((animation) => animation.cancel())
    }
  }, [game, play, socketId, visible])

  return { board, capture, flights: visible && flights?.game === game ? flights?.pieces : undefined, soundEnabled, toggleSound }
}
