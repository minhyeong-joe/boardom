import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { COUP_GAME_ID } from '../../shared/coup-room.mjs'
import { EXPLODING_KITTENS_GAME_ID } from '../../shared/exploding-kittens-room.mjs'
import { SECRET_HITLER_GAME_ID } from '../../shared/secret-hitler-room.mjs'
import { codenamesRooms } from '../games/codenames/rooms.js'
import { coupRooms } from '../games/coup/rooms.js'
import { explodingKittensRooms } from '../games/exploding-kittens/rooms.js'
import { secretHitlerRooms } from '../games/secret-hitler/rooms.js'
import { SPLENDOR_GAME_ID } from '../games/splendor/results.js'
import { splendorRooms } from '../games/splendor/rooms.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { valeRooms } from '../games/vale-of-eternity/socket/store/rooms.js'
import { roomMembers } from './rooms/store.js'

let stores

function roomStores() {
  return stores ??= new Map([
    [VALE_GAME_ID, valeRooms],
    [SPLENDOR_GAME_ID, splendorRooms],
    [CODENAMES_GAME_ID, codenamesRooms],
    [COUP_GAME_ID, coupRooms],
    [EXPLODING_KITTENS_GAME_ID, explodingKittensRooms],
    [SECRET_HITLER_GAME_ID, secretHitlerRooms],
  ])
}

export function findRoom(gameId, roomId) {
  return roomStores().get(gameId)?.getRoom(roomId)
}

export function findAccountRoom(accountId) {
  const userId = accountId.toString()
  for (const [gameId, store] of roomStores()) {
    const room = store.getRoomByUserId(userId)
    if (room) {
      const member = roomMembers(room).find((entry) => entry.userId === userId)
      if (member && (!member.membership || member.membership.isActive())) return { gameId, room, member }
    }
  }
  return null
}

export function roomHasSeat(room) {
  return room.status === 'waiting' && room.players.length < room.maxPlayers
}
