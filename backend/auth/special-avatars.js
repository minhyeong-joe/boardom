import { achievementAvatar as avatar } from '../../shared/avatars.mjs'

const designatedAccounts = new Map([
  [avatar.miduck, '6b1a3e9f2dda6112d569d514'],
  [avatar.sleeplendor, '6b1b69359a1a78f059c69f31'],
  [avatar.lux, '6b18ec566f186b46db4fc7d8'],
  [avatar.ttubi, '6b1b66b39a1a78f059c69f30'],
])

export function isDesignatedAvatarOwner(avatarId, userId) {
  return designatedAccounts.get(avatarId) === String(userId)
}

export function designatedAvatarIds(userId) {
  return [...designatedAccounts.keys()].filter((id) => isDesignatedAvatarOwner(id, userId))
}
