import {
  SECRET_HITLER_DEFAULT_FIRST_PRESIDENT, SECRET_HITLER_FIRST_PRESIDENT_MODES, SECRET_HITLER_PLAYER_COUNTS,
} from '../../../shared/secret-hitler-room.mjs'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'

const limits = { minPlayers: SECRET_HITLER_PLAYER_COUNTS[0], maxPlayers: SECRET_HITLER_PLAYER_COUNTS.at(-1) }
export const secretHitlerRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: SECRET_HITLER_FIRST_PRESIDENT_MODES,
  defaultFirstPlayerMode: SECRET_HITLER_DEFAULT_FIRST_PRESIDENT,
})

const handlers = createRoomHandlers(secretHitlerRooms, {
  ...limits,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, maxPlayers, firstPlayerMode, allowSpectators, isPublic, isPrivate, password, confirmRemoveSpectators } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (maxPlayers !== undefined && !SECRET_HITLER_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (firstPlayerMode !== undefined && !SECRET_HITLER_FIRST_PRESIDENT_MODES.includes(firstPlayerMode)) return null
    if ([allowSpectators, isPublic, isPrivate].some((value) => value !== undefined && typeof value !== 'boolean')) return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return { name, maxPlayers, firstPlayerMode, allowSpectators, isPrivate: privacy, password: privateRoom ? password : null, confirmRemoveSpectators }
  },
})

export const removeAccountFromSecretHitler = handlers.removeAccountFromRooms

export function registerSecretHitlerRooms(io, resolveIdentity, acquireMembership, roomNamespaces) {
  registerRoomSockets(io, { store: secretHitlerRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces })
}
