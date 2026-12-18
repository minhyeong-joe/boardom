import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { SPLENDOR_GEMS } from '../../../shared/splendor-room.mjs'
import { recordMatchMilestones } from '../../auth/match-milestones.js'
import { getPrestige } from './results.js'

export function recordSplendorMilestones(game) {
  // Overflow adds provisional tokens until the player confirms which ones to keep.
  if (game.pendingOverflow) return

  recordMatchMilestones(game, (player) => {
    const reached = []
    if (player.claimedNobles.length >= 2) reached.push(avatar.splendor2Nobles)
    if (game.maxScore === 15 && getPrestige(player) >= 20) reached.push(avatar.splendor20Points)
    if (SPLENDOR_GEMS.every((gem) => player.tokens[gem] >= 1)) reached.push(avatar.splendorThanos)
    return reached
  })
}
