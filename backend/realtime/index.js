import { Server } from 'socket.io'
import { broadcastGameState } from '../games/vale-of-eternity/socket/broadcast.js'
import { RoomEvents } from '../games/vale-of-eternity/socket/contracts.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { removeAccountFromVale } from '../games/vale-of-eternity/socket/handlers/room.js'
import { registerSocketHandlers } from '../games/vale-of-eternity/socket/index.js'
import { getGame, updateGamePlayerSocketId } from '../games/vale-of-eternity/socket/store/game.js'
import { getRoomByUserId, roomMembers, toRoomDetail } from '../games/vale-of-eternity/socket/store/rooms.js'
import { acquireRoomMembership } from './room-membership.js'

export function attachGameSockets(httpServer, { uiOrigin, resolveIdentity, acquireMembership = acquireRoomMembership, saveMatch } = {}) {
  const io = new Server(httpServer, {
    cors: { origin: uiOrigin || false },
    allowRequest: (request, callback) => {
      const { origin } = request.headers
      const protocol = request.socket.encrypted ? 'https' : 'http'
      const localOrigin = !uiOrigin && process.env.NODE_ENV !== 'production'
        ? `${protocol}://${request.headers.host}`
        : null
      callback(null, !origin || origin === uiOrigin || origin === localOrigin)
    },
    pingTimeout: 30_000,
  })

  registerSocketHandlers(io.of(`/${VALE_GAME_ID}`), resolveIdentity, acquireMembership, saveMatch)
  return io
}

export function removeGameAccount(io, userId, saveMatch) {
  removeAccountFromVale(io.of(`/${VALE_GAME_ID}`), userId, saveMatch)
}

export function updateGameAvatar(io, userId, avatarId) {
  const room = getRoomByUserId(userId)
  if (!room) return
  const member = roomMembers(room).find((member) => member.userId === userId)
  if (!member || member.avatarId === avatarId) return

  const vale = io.of(`/${VALE_GAME_ID}`)
  const socket = vale.sockets.get(member.socketId)
  if (!socket) return

  member.avatarId = avatarId
  socket.data.avatarId = avatarId
  vale.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) })
  if (updateGamePlayerSocketId(room.id, userId, member.socketId, { avatarId }) && room.status === 'in-progress') {
    broadcastGameState(vale, getGame(room.id))
  }
}
