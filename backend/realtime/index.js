import { Server } from 'socket.io'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { removeAccountFromVale } from '../games/vale-of-eternity/socket/handlers/room.js'
import { registerSocketHandlers } from '../games/vale-of-eternity/socket/index.js'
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
