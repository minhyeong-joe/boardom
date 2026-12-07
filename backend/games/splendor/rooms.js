import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'

const firstPlayerModes = ['rotating', 'randomized', 'loser-first']

export const splendorRooms = createRoomStore({
  firstPlayerModes,
  describeSettings: ({ isPrivate }) => ({ isPublic: !isPrivate }),
})

function parseSettings(payload, room) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const {
    name, firstPlayerMode, isPublic, isPrivate, password, maxPlayers,
    allowSpectators, confirmRemoveSpectators,
  } = payload
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
  if (firstPlayerMode !== undefined && !firstPlayerModes.includes(firstPlayerMode)) return null
  if (maxPlayers !== undefined && (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 4)) return null
  if ([isPublic, isPrivate, allowSpectators].some((value) => value !== undefined && typeof value !== 'boolean')) {
    return null
  }
  if (isPublic !== undefined && isPublic === isPrivate) return null
  if (password != null && typeof password !== 'string') return null

  const privacy = isPublic === undefined ? isPrivate : !isPublic
  const privateRoom = privacy ?? room?.isPrivate ?? false
  const nextPassword = password === undefined ? room?.password : password
  if (privateRoom && !nextPassword?.trim()) return null

  return {
    name, firstPlayerMode, isPrivate: privacy, maxPlayers, allowSpectators, confirmRemoveSpectators,
    password: privateRoom ? password : null,
  }
}

const handlers = createRoomHandlers(splendorRooms, { parseSettings })
export const removeAccountFromSplendor = handlers.removeAccountFromRooms

export function registerSplendorRoomSockets(io, resolveIdentity, acquireMembership) {
  registerRoomSockets(io, { store: splendorRooms, handlers, resolveIdentity, acquireMembership })
}
