import { DEFAULT_AVATAR_ID } from '../../shared/avatars.mjs'
export { DEFAULT_AVATAR_ID }

/** @returns {import('../../shared/room-member.js').RoomMemberIdentity} */
export function roomMemberIdentity({ userId, displayName, avatarId }) {
  return { userId, displayName, avatarId: avatarId ?? DEFAULT_AVATAR_ID }
}
