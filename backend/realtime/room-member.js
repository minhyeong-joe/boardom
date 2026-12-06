export const DEFAULT_AVATAR_ID = 'avatar_1'

/** @returns {import('../../shared/room-member.js').RoomMemberIdentity} */
export function roomMemberIdentity({ userId, displayName, avatarId }) {
  return { userId, displayName, avatarId: avatarId ?? DEFAULT_AVATAR_ID }
}
