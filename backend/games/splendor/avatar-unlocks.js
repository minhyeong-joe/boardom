import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { recordMatchMilestones } from '../../auth/match-milestones.js'
import { getPrestige } from './results.js'
import { getBonuses } from './turns.js'

export function recordSplendorMilestones(game) {
  // Overflow adds provisional tokens until the player confirms which ones to keep.
  if (game.pendingOverflow) return

  recordMatchMilestones(game, (player) => {
    const reached = []
    if (player.claimedNobles.length >= 2) reached.push(avatar.splendor2Nobles)
    if (game.maxScore === 15 && getPrestige(player) >= 20) reached.push(avatar.splendor20Points)
    if (Object.values(getBonuses(player)).every((count) => count >= 1)) reached.push(avatar.splendorThanos)
    return reached
  })
}
