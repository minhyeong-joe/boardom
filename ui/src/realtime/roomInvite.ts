export function readRoomInvite(hash: string) {
  const params = new URLSearchParams(hash.slice(1))
  const roomId = params.get('room')
  const inviteToken = params.get('invite')
  if (roomId && inviteToken) return { roomId, inviteToken }
}

export function roomInviteUrl(lobbyPath: string, roomId: string, inviteToken: string) {
  const url = new URL(lobbyPath, window.location.origin)
  url.hash = new URLSearchParams({ room: roomId, invite: inviteToken }).toString()
  return url.href
}
