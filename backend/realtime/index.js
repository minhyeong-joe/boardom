import { Server } from 'socket.io'
import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { COUP_GAME_ID } from '../../shared/coup-room.mjs'
import { EXPLODING_KITTENS_GAME_ID } from '../../shared/exploding-kittens-room.mjs'
import { SECRET_HITLER_GAME_ID } from '../../shared/secret-hitler-room.mjs'
import { codenamesRooms, registerCodenamesRooms, removeAccountFromCodenames } from '../games/codenames/rooms.js'
import { coupRooms, registerCoupRooms, removeAccountFromCoup } from '../games/coup/rooms.js'
import { explodingKittensRooms, refreshExplodingKittensPlayers, registerExplodingKittensRooms, removeAccountFromExplodingKittens } from '../games/exploding-kittens/rooms.js'
import { registerSecretHitlerRooms, removeAccountFromSecretHitler, secretHitlerRooms } from '../games/secret-hitler/rooms.js'
import { SPLENDOR_GAME_ID } from '../games/splendor/results.js'
import { registerSplendorRoomSockets, removeAccountFromSplendor, splendorRooms, updateSplendorPlayerAvatar } from '../games/splendor/rooms.js'
import { broadcastGameState } from '../games/vale-of-eternity/socket/broadcast.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { removeAccountFromVale } from '../games/vale-of-eternity/socket/handlers/room.js'
import { registerSocketHandlers } from '../games/vale-of-eternity/socket/index.js'
import { getGame, updateGamePlayerSocketId } from '../games/vale-of-eternity/socket/store/game.js'
import { valeRooms } from '../games/vale-of-eternity/socket/store/rooms.js'
import { acquireRoomMembership } from './room-membership.js'
import { findRoom } from './room-directory.js'
import { RoomEvents } from './rooms/events.js'
import { roomMembers } from './rooms/store.js'

export function getInviteRoomName(gameId, roomId) {
  return findRoom(gameId, roomId)?.name
}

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

  const roomNamespaces = new Map()
  registerSocketHandlers(io.of(`/${VALE_GAME_ID}`), resolveIdentity, acquireMembership, saveMatch, roomNamespaces)
  registerSplendorRoomSockets(io.of(`/${SPLENDOR_GAME_ID}`), resolveIdentity, acquireMembership, saveMatch, roomNamespaces)
  registerCodenamesRooms(io.of(`/${CODENAMES_GAME_ID}`), resolveIdentity, acquireMembership, saveMatch, roomNamespaces)
  registerCoupRooms(io.of(`/${COUP_GAME_ID}`), resolveIdentity, acquireMembership, roomNamespaces, saveMatch)
  registerExplodingKittensRooms(io.of(`/${EXPLODING_KITTENS_GAME_ID}`), resolveIdentity, acquireMembership, roomNamespaces, saveMatch)
  registerSecretHitlerRooms(io.of(`/${SECRET_HITLER_GAME_ID}`), resolveIdentity, acquireMembership, roomNamespaces, saveMatch)
  return io
}

export function removeGameAccount(io, userId, saveMatch) {
  removeAccountFromVale(io.of(`/${VALE_GAME_ID}`), userId, saveMatch)
  removeAccountFromSplendor(io.of(`/${SPLENDOR_GAME_ID}`), userId, saveMatch)
  removeAccountFromCodenames(io.of(`/${CODENAMES_GAME_ID}`), userId, saveMatch)
  removeAccountFromCoup(io.of(`/${COUP_GAME_ID}`), userId)
  removeAccountFromExplodingKittens(io.of(`/${EXPLODING_KITTENS_GAME_ID}`), userId)
  removeAccountFromSecretHitler(io.of(`/${SECRET_HITLER_GAME_ID}`), userId)
}

function updateRoomAvatar(namespace, store, userId, avatarId) {
  const room = store.getRoomByUserId(userId)
  if (!room) return
  const member = roomMembers(room).find((member) => member.userId === userId)
  if (!member || member.avatarId === avatarId) return

  const socket = namespace.sockets.get(member.socketId)
  if (!socket) return

  member.avatarId = avatarId
  socket.data.avatarId = avatarId
  namespace.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: store.toRoomDetail(room) })
  return { room, member }
}

export function updateGameAvatar(io, userId, avatarId) {
  updateRoomAvatar(io.of(`/${SECRET_HITLER_GAME_ID}`), secretHitlerRooms, userId, avatarId)
  updateRoomAvatar(io.of(`/${CODENAMES_GAME_ID}`), codenamesRooms, userId, avatarId)
  updateRoomAvatar(io.of(`/${COUP_GAME_ID}`), coupRooms, userId, avatarId)
  const kittens = io.of(`/${EXPLODING_KITTENS_GAME_ID}`)
  const updatedKittens = updateRoomAvatar(kittens, explodingKittensRooms, userId, avatarId)
  if (updatedKittens) refreshExplodingKittensPlayers(kittens, updatedKittens.room)
  const splendor = updateRoomAvatar(io.of(`/${SPLENDOR_GAME_ID}`), splendorRooms, userId, avatarId)
  if (splendor) updateSplendorPlayerAvatar(splendor.room, userId, avatarId)
  const vale = io.of(`/${VALE_GAME_ID}`)
  const updated = updateRoomAvatar(vale, valeRooms, userId, avatarId)
  if (!updated) return
  const { room, member } = updated
  if (updateGamePlayerSocketId(room.id, userId, member.socketId, { avatarId }) && room.status === 'in-progress') {
    broadcastGameState(vale, getGame(room.id))
  }
}
