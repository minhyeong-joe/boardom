import type { RoomPlayerProfile } from '../../../shared/room-member'

export async function getRoomPlayerProfile(userId: string, signal: AbortSignal): Promise<RoomPlayerProfile> {
  const response = await fetch(`/api/auth/players/${encodeURIComponent(userId)}`, { signal })
  if (!response.ok) throw new Error('Could not load player profile')
  return response.json()
}
