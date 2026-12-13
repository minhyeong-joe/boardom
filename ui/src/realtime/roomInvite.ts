export function readRoomInvite(hash: string) {
  const params = new URLSearchParams(hash.slice(1))
  const roomId = params.get('room')
  const inviteToken = params.get('invite')
  const friendAdmissionId = params.get('friendAdmission')
  if (roomId && friendAdmissionId) return { roomId, friendAdmissionId }
  if (roomId && inviteToken) return { roomId, inviteToken }
}

export function friendRoomPath({ id, gameId, roomId }: { id: string; gameId: string; roomId: string }) {
  return `/${encodeURIComponent(gameId)}/lobby#${new URLSearchParams({ room: roomId, friendAdmission: id })}`
}

export function roomInviteUrl(lobbyPath: string, roomId: string, inviteToken: string) {
  const gameId = lobbyPath.split('/')[1]
  const url = new URL(`/invite/${gameId}/${encodeURIComponent(roomId)}`, window.location.origin)
  url.hash = new URLSearchParams({ invite: inviteToken }).toString()
  return url.href
}

export function inviteLobbyHash(roomId: string, hash: string) {
  const inviteToken = new URLSearchParams(hash.slice(1)).get('invite')
  return inviteToken ? `#${new URLSearchParams({ room: roomId, invite: inviteToken })}` : ''
}
