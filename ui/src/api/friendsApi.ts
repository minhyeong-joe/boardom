import type { DirectMessage, FriendRoomAdmission, FriendsSnapshot } from '../../../shared/friends'

export function friendLimitError(error: unknown) {
  if (error instanceof Error && (error.message === 'friendLimitReached' || error.message === 'otherFriendLimitReached')) {
    return error.message
  }
}

async function friendsRequest(path: string, options?: RequestInit) {
  const response = await fetch(`/api/auth/friends${path}`, options)
  if (response.ok) return response
  const failure: { error?: string } | null = await response.json().catch(() => null)
  throw new Error(failure?.error ?? 'friendRequestFailed')
}

function post(path: string, body: object) {
  return friendsRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function getFriends(signal: AbortSignal): Promise<FriendsSnapshot> {
  const result: FriendsSnapshot = await (await friendsRequest('', { signal })).json()
  return {
    ...result,
    roomRequests: result.roomRequests ?? [],
    pendingRoomRequests: result.pendingRoomRequests ?? [],
    appearOffline: result.appearOffline ?? false,
    friends: result.friends.map((friend) => ({ ...friend, status: friend.status ?? 'offline', unread: friend.unread ?? 0 })),
  }
}

export async function sendFriendRequest(target: { displayName: string } | { userId: string }): Promise<{ status: 'sent' | 'pending' | 'accepted' }> {
  return (await post('/requests', target)).json()
}

export async function respondToFriendRequest(id: string, accepted: boolean) {
  await post(`/requests/${encodeURIComponent(id)}`, { accepted })
}

export async function removeFriend(friendId: string) {
  await post(`/${encodeURIComponent(friendId)}/remove`, {})
}

export async function updateFriendVisibility(appearOffline: boolean) {
  await post('/visibility', { appearOffline })
}

export async function markFriendRequestsSeen(friendRequests: string[], roomRequests: string[]) {
  await post('/seen', { friendRequests, roomRequests })
}

export async function getDirectMessages(friendId: string, signal: AbortSignal, before?: number): Promise<{
  messages: DirectMessage[]
  nextBefore?: number
}> {
  const path = `/${encodeURIComponent(friendId)}/messages${before ? `?before=${before}` : ''}`
  return (await friendsRequest(path, { signal })).json()
}

export async function sendDirectMessage(friendId: string, text: string, clientId: string): Promise<DirectMessage> {
  return (await post(`/${encodeURIComponent(friendId)}/messages`, { text, clientId })).json()
}

export async function markDirectMessagesRead(friendId: string, through: number) {
  await post(`/${encodeURIComponent(friendId)}/messages/read`, { through })
}

export async function sendRoomRequest(friendId: string, kind: 'invite' | 'join'): Promise<{ id: string; state: 'pending' | 'approved' }> {
  return (await post('/room-requests', { friendId, kind })).json()
}

export async function respondToRoomRequest(id: string, accepted: boolean): Promise<{ admission?: FriendRoomAdmission }> {
  const response = await post(`/room-requests/${encodeURIComponent(id)}`, { accepted })
  return response.status === 204 ? {} : response.json()
}
