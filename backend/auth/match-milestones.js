import { recordAvatarUnlocks } from './avatar-unlocks.js'

const trackedUnlocks = new WeakMap()

export function recordMatchMilestones(game, getReachedMilestones) {
  for (const player of game.players) {
    const reached = getReachedMilestones(player)
    const tracked = trackedUnlocks.get(player) ?? new Map()
    for (const id of reached) {
      if (!tracked.has(id)) tracked.set(id, false)
    }
    const ids = [...tracked.keys()].filter((id) => !tracked.get(id))
    if (ids.length === 0) continue

    trackedUnlocks.set(player, tracked)
    for (const id of ids) tracked.set(id, true)
    void recordAvatarUnlocks(player.userId, ids).catch((error) => {
      for (const id of ids) tracked.set(id, false)
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(), event: 'avatar.milestoneSaveFailed',
        matchId: game.matchId, userId: player.userId, errorType: error?.name,
      }))
    })
  }
}
