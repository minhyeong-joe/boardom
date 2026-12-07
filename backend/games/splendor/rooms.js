import { SPLENDOR_START_EVENT } from '../../../shared/splendor-room.mjs'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { clearBoard, roomBoard, startBoard } from './board.js'

const firstPlayerModes = ['rotating', 'randomized', 'loser-first']

export const splendorRooms = createRoomStore({
  firstPlayerModes,
  describeSettings: ({ isPrivate }) => ({ isPublic: !isPrivate }),
  detailSettings: (room) => ({ board: roomBoard(room) }),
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

const handlers = createRoomHandlers(splendorRooms, {
  parseSettings,
  handleGameDeparture(room, { wasPlayer }) {
    if (wasPlayer) clearBoard(room)
  },
})
export const removeAccountFromSplendor = handlers.removeAccountFromRooms

export function registerSplendorRoomSockets(io, resolveIdentity, acquireMembership) {
  registerRoomSockets(io, {
    store: splendorRooms, handlers, resolveIdentity, acquireMembership,
    onConnection(socket) {
      socket.on(SPLENDOR_START_EVENT, (payload, acknowledge) => {
        if (typeof acknowledge !== 'function') return
        const room = splendorRooms.getRoomBySocketId(socket.id)
        if (!room || room.id !== payload?.roomId) return acknowledge({ ok: false, code: 'NOT_IN_ROOM' })
        if (room.hostSocketId !== socket.id) return acknowledge({ ok: false, code: 'NOT_HOST' })
        if (room.status !== 'waiting') return acknowledge({ ok: false, code: 'GAME_IN_PROGRESS' })
        if (room.players.length < 2 || room.players.length > 4) return acknowledge({ ok: false, code: 'NEED_PLAYERS' })
        if (room.players.some((player) =>
          !player.isConnected || (player.userId !== room.hostUserId && !player.isReady))) {
          return acknowledge({ ok: false, code: 'PLAYERS_NOT_READY' })
        }

        startBoard(room)
        closeRoomVote(io, room)
        room.status = 'in-progress'
        const roomDetail = splendorRooms.toRoomDetail(room)
        io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail })
        io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, splendorRooms.toRoomInfo(room))
        acknowledge({ ok: true, roomDetail })
      })
    },
  })
}
