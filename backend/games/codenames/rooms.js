import { CODENAMES_FIRST_TURNS, CODENAMES_PLAYER_COUNTS } from '../../../shared/codenames-room.mjs'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'

const minPlayers = CODENAMES_PLAYER_COUNTS[0]
const maxPlayers = CODENAMES_PLAYER_COUNTS.at(-1)
const limits = { minPlayers, maxPlayers }

export const codenamesRooms = createRoomStore({
  ...limits,
  firstPlayerModes: CODENAMES_FIRST_TURNS,
  defaultFirstPlayerMode: 'randomized',
  defaultMaxPlayers: maxPlayers,
})

const handlers = createRoomHandlers(codenamesRooms, {
  ...limits,
  acknowledgeUpdates: true,
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, firstPlayerMode, maxPlayers, allowSpectators, password, isPublic, isPrivate, confirmRemoveSpectators } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (firstPlayerMode !== undefined && !CODENAMES_FIRST_TURNS.includes(firstPlayerMode)) return null
    if (maxPlayers !== undefined && !CODENAMES_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (allowSpectators !== undefined && typeof allowSpectators !== 'boolean') return null
    if (isPrivate !== undefined && typeof isPrivate !== 'boolean') return null
    if (isPublic !== undefined && typeof isPublic !== 'boolean') return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return {
      name, firstPlayerMode, maxPlayers, allowSpectators, isPrivate: privacy, confirmRemoveSpectators,
      password: privateRoom ? password : null,
    }
  },
})

export const removeAccountFromCodenames = handlers.removeAccountFromRooms

export function registerCodenamesRooms(io, resolveIdentity, acquireMembership) {
  registerRoomSockets(io, { store: codenamesRooms, handlers, resolveIdentity, acquireMembership })
}
