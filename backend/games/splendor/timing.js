import { GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { SPLENDOR_NOBLE_SECONDS, SPLENDOR_TURN_SECONDS } from '../../../shared/splendor-room.mjs'

const clocks = new WeakMap()

export function stopSplendorClock(game) {
  clearTimeout(clocks.get(game)?.timeout)
  clocks.delete(game)
}

export function splendorClockView(game) {
  const clock = clocks.get(game)
  if (!clock) return undefined
  const { kind, endsAt, durationMs } = clock
  return { kind, endsAt, durationMs, remainingMs: Math.max(0, endsAt - Date.now()) }
}

export function expireSplendorClock(game) {
  const clock = clocks.get(game)
  if (!clock) return false
  if (clock.expired) return true
  if (Date.now() < clock.endsAt) return false

  clock.expired = true
  clearTimeout(clock.timeout)
  clock.timeout = setTimeout(() => {
    if (clocks.get(game) === clock) clock.onExpire()
  }, GAME_TIMER_EXPIRY_DELAY_MS)
  clock.timeout.unref()
  clock.onTimeout()
  return true
}

export function syncSplendorClock(game, pace, { onTimeout, onExpire }) {
  if (game.phase === 'finished' || !Object.hasOwn(SPLENDOR_TURN_SECONDS, pace)) {
    stopSplendorClock(game)
    return
  }
  const kind = game.phase === 'choose-noble' ? 'noble' : 'turn'
  const previous = clocks.get(game)
  if (previous?.kind === kind && previous.turnNumber === game.turnNumber) return

  stopSplendorClock(game)
  const durationMs = 1000 * (kind === 'noble' ? SPLENDOR_NOBLE_SECONDS : SPLENDOR_TURN_SECONDS[pace])
  const clock = { turnNumber: game.turnNumber, kind, durationMs, endsAt: Date.now() + durationMs, onTimeout, onExpire }
  clocks.set(game, clock)

  function schedule() {
    clock.timeout = setTimeout(() => {
      if (clocks.get(game) === clock && !expireSplendorClock(game)) schedule()
    }, Math.max(0, clock.endsAt - Date.now()))
    clock.timeout.unref()
  }
  schedule()
}
