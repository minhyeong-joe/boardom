import type { RoomMemberIdentity } from './room-member'

export type FriendStatus = 'inGame' | 'waiting' | 'online' | 'offline'
export type FriendIdentity = RoomMemberIdentity & {
  status: FriendStatus
  gameId?: string
  roomJoin?: 'available' | 'full'
  unread: number
  lastMessageAt?: number
}

export type DirectMessage = {
  id: string
  sequence: number
  senderId: string
  text: string
  sentAt: number
}

export type FriendRoomAdmission = { id: string; gameId: string; roomId: string }
export type FriendRoomNotice = {
  id: string
  kind: 'invite' | 'join'
  state: 'pending' | 'approved'
  sender: RoomMemberIdentity
  gameId: string
  sentAt: number
  seen: boolean
  admission?: FriendRoomAdmission
}

export type FriendsSnapshot = {
  friends: FriendIdentity[]
  incoming: { id: string; sender: RoomMemberIdentity; sentAt: number; seen: boolean }[]
  outgoing: string[]
  roomRequests: FriendRoomNotice[]
  pendingRoomRequests: { kind: 'invite' | 'join'; friendId: string }[]
  appearOffline: boolean
}

export type FriendsUpdate = { kind: 'list' } | { kind: 'message'; id: string; friendId: string; own?: boolean } | { kind: 'request'; id: string }
