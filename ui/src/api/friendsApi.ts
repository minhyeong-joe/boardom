import type { RoomMemberIdentity } from '../../../shared/room-member'

type FriendsResult = {
  friends: RoomMemberIdentity[]
  incoming: { id: string; sender: RoomMemberIdentity; sentAt: number }[]
  outgoing: string[]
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

export async function getFriends(signal: AbortSignal): Promise<FriendsResult> {
  return (await friendsRequest('', { signal })).json()
}

export async function sendFriendRequest(target: { displayName: string } | { userId: string }): Promise<{ status: 'sent' | 'pending' | 'accepted' }> {
  return (await post('/requests', target)).json()
}

export async function respondToFriendRequest(id: string, accepted: boolean) {
  await post(`/requests/${encodeURIComponent(id)}`, { accepted })
}
