import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import { recordAvatarUnlocks } from '../../auth/avatar-unlocks.js'
import { isDesignatedAvatarOwner } from '../../auth/special-avatars.js'
import { applySecretHitlerAction } from './game.js'

export function applySecretHitlerActionWithAvatars(game, userId, decisionId, action) {
  const code = applySecretHitlerAction(game, userId, decisionId, action)
  if (code) return code

  const execution = game.history.at(-1)
  if (action.type === 'use-power' && execution?.type === 'power-used' && execution.power === 'execution' &&
      isDesignatedAvatarOwner(avatar.ttubi, execution.targetUserId) &&
      game.seats.some((seat) => seat.userId === userId && !seat.isBot)) {
    void recordAvatarUnlocks(userId, [avatar.ttubi]).catch((error) => {
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(), event: 'avatar.milestoneSaveFailed',
        matchId: game.matchId, userId, errorType: error?.name,
      }))
    })
  }
}
