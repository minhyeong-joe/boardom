import { COUP_FIRST_PLAYER_MODES, COUP_GAME_ID, COUP_PACES, COUP_PLAYER_COUNTS } from '../../../shared/coup-room.mjs'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'

const limits = { minPlayers: COUP_PLAYER_COUNTS[0], maxPlayers: COUP_PLAYER_COUNTS.at(-1) }

export const coupRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: COUP_FIRST_PLAYER_MODES,
  defaultFirstPlayerMode: COUP_FIRST_PLAYER_MODES[0],
  supportsSeatOrder: true,
  gameSettings: ({ pace }, room) => ({ pace: pace ?? room?.pace ?? COUP_PACES[0] }),
  describeSettings: ({ pace }) => ({ pace }),
})

function parseSettings(payload, room) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const { name, maxPlayers, firstPlayerMode, pace, isPublic, isPrivate, password, allowSpectators, confirmRemoveSpectators } = payload
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
  if (maxPlayers !== undefined && !COUP_PLAYER_COUNTS.includes(maxPlayers)) return null
  if (firstPlayerMode !== undefined && !COUP_FIRST_PLAYER_MODES.includes(firstPlayerMode)) return null
  if (pace !== undefined && !COUP_PACES.includes(pace)) return null
  if ([isPublic, isPrivate, allowSpectators].some(value => value !== undefined && typeof value !== 'boolean')) return null
  if (isPublic !== undefined && isPublic === isPrivate) return null
  if (password !== undefined && typeof password !== 'string') return null

  const privacy = isPublic === undefined ? isPrivate : !isPublic
  const privateRoom = privacy ?? room?.isPrivate ?? false
  const nextPassword = password ?? room?.password
  if (privateRoom && !nextPassword?.trim()) return null
  return {
    name, maxPlayers, firstPlayerMode, pace, allowSpectators, confirmRemoveSpectators,
    isPrivate: privacy,
    password: privateRoom ? password : null,
  }
}

function logSocketEvent(event, details) {
  console.info(JSON.stringify({ timestamp: new Date().toISOString(), gameId: COUP_GAME_ID, event, ...details }))
}

const handlers = createRoomHandlers(coupRooms, {
  ...limits,
  parseSettings,
  logSocketEvent,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
})

export const removeAccountFromCoup = handlers.removeAccountFromRooms

export function registerCoupRooms(io, resolveIdentity, acquireMembership, roomNamespaces) {
  registerRoomSockets(io, { store: coupRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces, logSocketEvent })
}
