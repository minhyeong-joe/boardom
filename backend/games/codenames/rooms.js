import {
  CODENAMES_FIRST_TURNS, CODENAMES_PLAYER_COUNTS, CODENAMES_STARTED_EVENT, CODENAMES_TEAMS,
  CODENAMES_WAITING_EVENT, codenamesStartIssue, codenamesTeamCapacity,
} from '../../../shared/codenames-room.mjs'
import { publishChatEntry } from '../../realtime/rooms/chat.js'
import { RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'

const minPlayers = CODENAMES_PLAYER_COUNTS[0]
const maxPlayers = CODENAMES_PLAYER_COUNTS.at(-1)
const limits = { minPlayers, maxPlayers }
// The shared role switch creates a new member object. Returning from spectating
// therefore starts with a clean team and spymaster preference.
const teamPreferences = new WeakMap()
const playerDetails = (player) => teamPreferences.get(player) ?? { team: null, wantsSpymaster: false }

export const codenamesRooms = createRoomStore({
  ...limits,
  firstPlayerModes: CODENAMES_FIRST_TURNS,
  defaultFirstPlayerMode: 'randomized',
  defaultMaxPlayers: maxPlayers,
  hostReadyByDefault: false,
  playerDetails,
})

const handlers = createRoomHandlers(codenamesRooms, {
  ...limits,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
  canToggleReady: () => false,
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, firstPlayerMode, maxPlayers, allowSpectators, password, isPublic, isPrivate, confirmRemoveSpectators } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (firstPlayerMode !== undefined && !CODENAMES_FIRST_TURNS.includes(firstPlayerMode)) return null
    if (maxPlayers !== undefined && !CODENAMES_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (maxPlayers !== undefined && room && CODENAMES_TEAMS.some((team) =>
      room.players.filter((player) => playerDetails(player).team === team).length > codenamesTeamCapacity(maxPlayers)
    )) return null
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
  registerRoomSockets(io, {
    store: codenamesRooms, handlers, resolveIdentity, acquireMembership,
    onConnection(socket) {
      socket.on(CODENAMES_WAITING_EVENT, (payload, acknowledge) => {
        if (typeof acknowledge !== 'function') return
        const room = codenamesRooms.getRoomBySocketId(socket.id)
        if (!room || room.id !== payload?.roomId || room.status !== 'waiting') {
          return acknowledge({ ok: false, code: 'NOT_IN_ROOM' })
        }
        const code = applyWaitingAction(io, socket, room, payload)
        acknowledge(code ? { ok: false, code } : { ok: true })
      })
    },
  })
}

function applyWaitingAction(io, socket, room, payload) {
  if (payload.action === 'start') {
    if (room.hostSocketId !== socket.id) return 'NOT_HOST'
    const issue = codenamesStartIssue(codenamesRooms.toRoomDetail(room).players, room.maxPlayers, room.hostUserId)
    if (issue) return issue
    io.to(room.id).emit(CODENAMES_STARTED_EVENT, { roomId: room.id })
    return
  }

  const player = room.players.find((member) => member.socketId === socket.id)
  if (!player) return 'NOT_A_PLAYER'
  const current = playerDetails(player)

  switch (payload.action) {
    case 'team': {
      const { team } = payload
      if (team !== null && !CODENAMES_TEAMS.includes(team)) return 'INVALID_PAYLOAD'
      if (team === current.team) return
      if (team && room.players.filter((member) => playerDetails(member).team === team).length >= codenamesTeamCapacity(room.maxPlayers)) {
        return 'TEAM_FULL'
      }
      teamPreferences.set(player, { team, wantsSpymaster: false })
      if (player.isReady) {
        player.isReady = false
        publishChatEntry(io, room, player, { kind: 'ready', isReady: false })
      }
      break
    }
    case 'volunteer':
      if (!current.team || typeof payload.wantsSpymaster !== 'boolean') return 'INVALID_PAYLOAD'
      teamPreferences.set(player, { ...current, wantsSpymaster: payload.wantsSpymaster })
      break
    case 'ready':
      if (player.userId === room.hostUserId) return
      if (!current.team || typeof payload.isReady !== 'boolean') return 'INVALID_PAYLOAD'
      if (player.isReady === payload.isReady) return
      player.isReady = payload.isReady
      publishChatEntry(io, room, player, { kind: 'ready', isReady: player.isReady })
      break
    default:
      return 'INVALID_PAYLOAD'
  }

  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: codenamesRooms.toRoomDetail(room) })
}
