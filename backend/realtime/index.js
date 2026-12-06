import { Server } from 'socket.io'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { registerSocketHandlers } from '../games/vale-of-eternity/socket/index.js'

export function attachGameSockets(httpServer, { uiOrigin, resolveIdentity } = {}) {
  const io = new Server(httpServer, {
    cors: { origin: uiOrigin || false },
    allowRequest: (request, callback) => {
      const { origin } = request.headers
      callback(null, !origin || origin === uiOrigin)
    },
    pingTimeout: 30_000,
  })

  registerSocketHandlers(io.of(`/${VALE_GAME_ID}`), resolveIdentity)
  return io
}
