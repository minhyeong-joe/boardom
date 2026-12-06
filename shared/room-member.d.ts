/** Public account identity used by room and game views across Boardom. */
export interface RoomMemberIdentity {
  userId: string
  displayName: string
  avatarId: string
}

export interface RoomPlayerProfile extends RoomMemberIdentity {
  username: string | null
}
