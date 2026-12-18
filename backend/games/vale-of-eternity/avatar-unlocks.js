import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { recordMatchMilestones } from '../../auth/match-milestones.js'
import { VALE_AVATAR_SCORE, valeFamilies } from './results.js'

export function recordValeMilestones(game) {
  recordMatchMilestones(game, (player) => {
    const reached = []
    if (player.score >= VALE_AVATAR_SCORE) reached.push(avatar.valeScore70)
    if (valeFamilies.every((family) => player.summonedFamilies?.includes(family))) {
      reached.push(avatar.valeSummonAllFamilies)
    }
    return reached
  })
}
