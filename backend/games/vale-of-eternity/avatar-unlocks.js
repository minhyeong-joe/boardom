import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { recordAvatarUnlocks } from '../../auth/avatar-unlocks.js'
import { VALE_AVATAR_SCORE, valeFamilies } from './results.js'

const trackedUnlocks = new WeakMap()

export function recordValeMilestones(game) {
  for (const player of game.players) {
    const reached = []
    if (player.score >= VALE_AVATAR_SCORE) reached.push(avatar.valeScore70)
    if (valeFamilies.every((family) => player.summonedFamilies?.includes(family))) {
      reached.push(avatar.valeSummonAllFamilies)
    }
    if (reached.length === 0) continue

    const tracked = trackedUnlocks.get(player) ?? new Set()
    const ids = reached.filter((id) => !tracked.has(id))
    if (ids.length === 0) continue

    // The committed player object is kept throughout the match, including after actions resolve.
    trackedUnlocks.set(player, tracked)
    for (const id of ids) tracked.add(id)
    void recordAvatarUnlocks(player.userId, ids).catch((error) => {
      for (const id of ids) tracked.delete(id)
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(), event: 'avatar.milestoneSaveFailed',
        matchId: game.matchId, userId: player.userId, errorType: error?.name,
      }))
    })
  }
}
