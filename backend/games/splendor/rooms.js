import { SplendorGameEvents } from '../../../shared/splendor-game.mjs'
import { GAME_TIMER_EXPIRED } from '../../../shared/game-timer.mjs'
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_MAX_SCORES, SPLENDOR_PACES, SPLENDOR_START_EVENT } from '../../../shared/splendor-room.mjs'
import { publicStandings } from '../../matches/standings.js'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { recordSplendorMilestones } from './avatar-unlocks.js'
import { clearBoard, getBoard, roomBoard, startBoard } from './board.js'
import { interruptedSplendorMatch, persistSplendorMatch, SPLENDOR_GAME_ID } from './results.js'
import { applyTurnAction, applyTurnTimeout, getActivePlayer } from './turns.js'
import { expireSplendorClock, syncSplendorClock } from './timing.js'
import { broadcastGameState, gameView, sendGameState } from './views.js'

const firstPlayerModes = ['rotating', 'randomized', 'loser-first']

export const splendorRooms = createRoomStore({
  firstPlayerModes,
  supportsSeatOrder: true,
  gameSettings: ({ maxScore, pace }, room) => ({
    maxScore: maxScore ?? room?.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE,
    pace: pace ?? room?.pace ?? SPLENDOR_PACES[0],
  }),
  describeSettings: ({ isPrivate, maxScore = SPLENDOR_DEFAULT_MAX_SCORE, pace = SPLENDOR_PACES[0] }) => ({ isPublic: !isPrivate, maxScore, pace }),
  detailSettings: (room) => ({ board: roomBoard(room) }),
})

function parseSettings(payload, room) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const {
    name, firstPlayerMode, isPublic, isPrivate, password, maxPlayers, maxScore, pace,
    allowSpectators, confirmRemoveSpectators,
  } = payload
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
  if (firstPlayerMode !== undefined && !firstPlayerModes.includes(firstPlayerMode)) return null
  if (maxScore !== undefined && !SPLENDOR_MAX_SCORES.includes(maxScore)) return null
  if (pace !== undefined && !SPLENDOR_PACES.includes(pace)) return null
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
    name, firstPlayerMode, isPrivate: privacy, maxPlayers, maxScore, pace, allowSpectators, confirmRemoveSpectators,
    password: privateRoom ? password : null,
  }
}

const handlers = createRoomHandlers(splendorRooms, {
  parseSettings,
  logSocketEvent,
  onRoomJoin: sendGameState,
  handleGameDeparture(room, { wasPlayer, kicked, userId, username, saveMatch }) {
    const game = wasPlayer && getBoard(room)
    if (!game) return
    clearBoard(room)

    const reason = kicked ? 'ended_early' : 'player_left'
    let finalStandings
    if (!kicked && game.phase !== 'finished') {
      const match = interruptedSplendorMatch(game, userId)
      finalStandings = publicStandings(match.players)
      void persistSplendorMatch(saveMatch, match)
    }
    logSocketEvent(SplendorGameEvents.ENDED, { roomId: room.id, userId, game, reason })
    return {
      matchId: game.matchId,
      finalStandings,
      notify: (io) => io.to(room.id).emit(SplendorGameEvents.ENDED, {
        roomId: room.id, matchId: game.matchId, reason,
        ...(finalStandings && { username, finalStandings }),
      }),
    }
  },
  notifyExpired(socket, room, member, departure) {
    if (!departure?.matchId) return socket.emit(RoomEvents.LEFT, { roomId: room.id })
    socket.emit(SplendorGameEvents.ENDED, {
      roomId: room.id, matchId: departure.matchId, reason: 'session_expired',
      username: member.username, finalStandings: departure.finalStandings,
    })
  },
})
export const removeAccountFromSplendor = handlers.removeAccountFromRooms

function logSocketEvent(event, { roomId = null, userId, game, code, reason, actionType } = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(), gameId: SPLENDOR_GAME_ID, event, roomId, actor: { userId },
    outcome: code ? 'rejected' : 'processed', reason: code ?? reason, actionType,
    matchId: game?.matchId, revision: game?.revision, turnNumber: game?.turnNumber, phase: game?.phase,
    activePlayerId: game && getActivePlayer(game)?.userId, finalRound: game?.finalRound,
  }))
}

function registerGameRequest(socket, event, handler) {
  socket.on(event, (payload, acknowledge) => {
    const reply = acknowledge ?? payload
    if (typeof reply !== 'function') return
    const room = splendorRooms.getRoomBySocketId(socket.id)
    const previousGame = room && getBoard(room)
    const valid = payload !== null && typeof payload === 'object' && !Array.isArray(payload) &&
      typeof payload.roomId === 'string'
    const result = valid ? handler(payload, room) : { ok: false, code: 'INVALID_PAYLOAD' }
    const currentRoom = splendorRooms.getRoomBySocketId(socket.id) ?? room
    const game = (currentRoom && getBoard(currentRoom)) || previousGame
    logSocketEvent(event, {
      roomId: currentRoom?.id, userId: socket.data.userId, code: result.code, game,
      actionType: event === SplendorGameEvents.ACTION && result.ok ? payload.action.type : undefined,
    })
    reply(result)
  })
}

function publishRoom(io, room) {
  const roomDetail = splendorRooms.toRoomDetail(room)
  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail })
  io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, splendorRooms.toRoomInfo(room))
  return roomDetail
}

function discardGame(io, room) {
  const game = getBoard(room)
  if (!game) return
  clearBoard(room)
  logSocketEvent(SplendorGameEvents.ENDED, { roomId: room.id, game, reason: 'ended_early' })
  io.to(room.id).emit(SplendorGameEvents.ENDED, { reason: 'ended_early', roomId: room.id, matchId: game.matchId })
  publishRoom(io, room)
}

export function updateSplendorPlayerAvatar(room, userId, avatarId) {
  const player = getBoard(room)?.players.find((entry) => entry.userId === userId)
  if (player) player.avatarId = avatarId
}

export function registerSplendorRoomSockets(io, resolveIdentity, acquireMembership, saveMatch, roomNamespaces) {
  function publishGame(room, game) {
    const activeUserId = getActivePlayer(game)?.userId
    syncSplendorClock(game, game.pace, {
      onTimeout() {
        const player = room.players.find(({ userId }) => userId === activeUserId)
        if (player?.isConnected) io.sockets.get(player.socketId)?.emit(GAME_TIMER_EXPIRED, { roomId: room.id })
      },
      onExpire() {
        if (getBoard(room) !== game) return
        applyTurnTimeout(game)
        publishGame(room, game)
      },
    })
    broadcastGameState(io, room, game)
    recordSplendorMilestones(game)
    if (game.result) {
      void persistSplendorMatch(saveMatch, game.result)
      closeRoomVote(io, room)
      clearBoard(room)
      publishRoom(io, room)
    }
  }

  registerRoomSockets(io, {
    roomNamespaces,
    store: splendorRooms, handlers, resolveIdentity, acquireMembership, saveMatch, logSocketEvent,
    voteOptions: { getGame: (roomId) => getBoard(splendorRooms.getRoom(roomId)), discardGame },
    updateGamePlayerSocketId(roomId, userId, _socketId, { avatarId }) {
      updateSplendorPlayerAvatar(splendorRooms.getRoom(roomId), userId, avatarId)
    },
    onRoomResume: sendGameState,
    onConnection(socket, restoreRoom) {
      registerGameRequest(socket, SPLENDOR_START_EVENT, ({ roomId }, room) => {
        if (room?.id !== roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
        if (room.status !== 'waiting') return { ok: false, code: 'GAME_IN_PROGRESS' }
        if (room.players.length < 2 || room.players.length > 4) return { ok: false, code: 'NEED_PLAYERS' }
        if (room.players.some((player) =>
          !player.isConnected || (player.userId !== room.hostUserId && !player.isReady))) {
          return { ok: false, code: 'PLAYERS_NOT_READY' }
        }

        startBoard(room)
        closeRoomVote(io, room)
        room.status = 'in-progress'
        const roomDetail = publishRoom(io, room)
        publishGame(room, getBoard(room))
        return { ok: true, roomDetail }
      })

      registerGameRequest(socket, SplendorGameEvents.REQUEST_STATE, ({ roomId }) => {
        const room = restoreRoom(roomId, false)
        if (!room) return { ok: false, code: 'NOT_IN_ROOM' }
        return { ok: true, state: gameView(room, socket.data.userId) }
      })

      registerGameRequest(socket, SplendorGameEvents.ACTION, ({ roomId, matchId, revision, action }, room) => {
        if (typeof matchId !== 'string' || !Number.isSafeInteger(revision) || revision < 0) {
          return { ok: false, code: 'INVALID_PAYLOAD' }
        }
        if (room?.id !== roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        const game = getBoard(room)
        if (!game) return { ok: false, code: 'NO_ACTIVE_GAME' }
        if (!room.players.some(({ socketId }) => socketId === socket.id)) return { ok: false, code: 'NOT_PLAYER' }
        if (game.matchId !== matchId || game.revision !== revision) return { ok: false, code: 'STALE_STATE' }
        if (expireSplendorClock(game)) return { ok: false, code: 'TURN_EXPIRED' }

        const result = applyTurnAction(game, socket.data.userId, action)
        if (!result.ok) return result

        publishGame(room, game)
        return { ok: true, matchId, revision: game.revision }
      })
    },
  })
}
