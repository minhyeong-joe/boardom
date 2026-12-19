import { randomInt, randomUUID } from 'node:crypto'
import { CoupGameEvents } from '../../../shared/coup-game.mjs'
import { COUP_FIRST_PLAYER_MODES, COUP_GAME_ID, COUP_PACES, COUP_PLAYER_COUNTS } from '../../../shared/coup-room.mjs'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { matchSeats, nextStartingSeat } from '../../realtime/rooms/seats.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { applyCoupAction, applyCoupTimeout, coupGameView, createCoupGame, departCoupGame, lockCoupClock, stopCoupGame } from './game.js'

const limits = { minPlayers: COUP_PLAYER_COUNTS[0], maxPlayers: COUP_PLAYER_COUNTS.at(-1) }
const matches = new WeakMap()
const reviews = new WeakMap()
const timers = new WeakMap()

function startIssue(room) {
  if (room.status !== 'waiting') return 'ROOM_UNAVAILABLE'
  if (!room.players.some(({ userId }) => userId === room.hostUserId)) return 'HOST_NOT_SEATED'
  if (room.players.length < limits.minPlayers || room.players.length > room.maxPlayers) return 'INVALID_PLAYER_COUNT'
  if (room.players.some(({ isConnected }) => !isConnected)) return 'PLAYERS_DISCONNECTED'
  if (room.players.some(({ userId, isReady }) => userId !== room.hostUserId && !isReady)) return 'PLAYERS_NOT_READY'
  return null
}

export const coupRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: COUP_FIRST_PLAYER_MODES,
  defaultFirstPlayerMode: COUP_FIRST_PLAYER_MODES[0],
  supportsSeatOrder: true,
  gameSettings: ({ pace }, room) => ({ pace: pace ?? room?.pace ?? COUP_PACES[0] }),
  describeSettings: ({ pace }) => ({ pace }),
  detailSettings: (room) => ({
    startIssue: startIssue(room),
    reviewingUserIds: room.status === 'finished' ? reviewingPlayers(room) : [],
  }),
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
  onRoomJoin(socket, room) {
    if (room.status === 'finished') reviews.get(room).set(socket.data.userId, matches.get(room).game)
    sendState(socket, room)
  },
  handleGameDeparture(room, { deleted, wasPlayer, userId }) {
    if (deleted) {
      cancelTimer(room)
      matches.delete(room)
      reviews.delete(room)
      return
    }
    reviews.get(room)?.delete(userId)
    if (room.status === 'finished') reopenRoom(room)
    const game = matches.get(room)?.game
    if (!wasPlayer || room.status !== 'in-progress' || !departCoupGame(game, userId, Date.now())) return
    logTransition('coup:departure', room, userId, game)
    return { notify: (io) => publishTransition(io, room, game) }
  },
})

export const removeAccountFromCoup = handlers.removeAccountFromRooms

export function registerCoupRooms(io, resolveIdentity, acquireMembership, roomNamespaces) {
  registerRoomSockets(io, {
    store: coupRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces, logSocketEvent,
    onRoomResume: sendState,
    voteOptions: {
      getGame(roomId) {
        const room = coupRooms.getRoom(roomId)
        if (room?.status === 'finished') return { phase: 'finished' }
        return matches.get(room)?.game
      },
      canVote(room, userId) {
        return room.status !== 'in-progress' ||
          matches.get(room).game.seats.some((seat) => seat.userId === userId && !seat.placement)
      },
      discardGame(namespace, room) {
        const { game } = matches.get(room)
        stopCoupGame(game)
        logTransition('coup:end-early', room, undefined, game)
        publishTransition(namespace, room, game)
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, CoupGameEvents.START, (room, _payload, now) => startMatch(io, socket, room, now))
      registerRequest(socket, CoupGameEvents.REQUEST_STATE, (room) => ({
        ok: true, roomId: room.id, state: memberView(socket, room),
      }), restoreRoom)
      registerRequest(socket, CoupGameEvents.ACTION, (room, payload, now) => applyCommand(io, socket, room, payload, now))
    },
  })
}

function startMatch(io, socket, room, now) {
  if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
  const issue = startIssue(room)
  if (issue) return { ok: false, code: issue }
  const { players } = coupRooms.toRoomDetail(room)
  const rotating = room.firstPlayerMode === 'rotating'
  const randomStarter = rotating ? undefined : players[randomInt(players.length)]
  const seats = matchSeats(players, room.seatOrder)
  const startIndex = nextStartingSeat(room.lastRotatingStartIndex, seats.length)
  const game = createCoupGame({
    roomId: room.id, matchId: randomUUID(), players: seats, pace: room.pace,
    firstPlayerId: (randomStarter ?? seats[startIndex]).userId, now, pickIndex: randomInt,
  })
  if (rotating) room.lastRotatingStartIndex = startIndex
  reviews.delete(room)
  matches.set(room, { game, accepted: new Map() })
  closeRoomVote(io, room)
  room.status = 'in-progress'
  publishRoom(io, room)
  publishTransition(io, room, game)
  return { ok: true, matchId: game.matchId, revision: game.revision }
}

function applyCommand(io, socket, room, { matchId, decisionId, commandId, action }, now) {
  const { userId } = socket.data
  if (action?.type === 'return-to-waiting') {
    const roomReviews = reviews.get(room)
    if (!roomReviews?.has(userId) || roomReviews.get(userId).matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
    roomReviews.delete(userId)
    if (room.status === 'finished') reopenRoom(room)
    publishRoom(io, room)
    publishGame(io, room)
    return { ok: true }
  }
  const match = matches.get(room)
  if (!match || match.game.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
  if (!room.players.some((player) => player.socketId === socket.id)) return { ok: false, code: 'NOT_A_PLAYER' }
  if (!Number.isSafeInteger(decisionId) || typeof commandId !== 'string' || !commandId.trim() || commandId.length > 128) {
    return { ok: false, code: 'INVALID_PAYLOAD' }
  }
  const { game, accepted } = match
  const key = JSON.stringify([userId, commandId])
  const previous = accepted.get(key)
  if (previous) {
    return previous.decisionId === decisionId
      ? { ok: true, revision: previous.revision }
      : { ok: false, code: 'COMMAND_ID_REUSED' }
  }
  const placementsBefore = game.seats.filter(({ eliminationReason }) => eliminationReason).length
  const code = applyCoupAction(game, userId, decisionId, action, now)
  if (code) {
    if (code === 'TIME_EXPIRED') expireClock(io, room, game, now)
    return { ok: false, code }
  }
  accepted.set(key, { decisionId, revision: game.revision })
  if (game.seats.filter(({ eliminationReason }) => eliminationReason).length > placementsBefore) closeRoomVote(io, room)
  publishTransition(io, room, game)
  return { ok: true, revision: game.revision }
}

function reviewingPlayers(room) {
  const game = matches.get(room)?.game
  const roomReviews = reviews.get(room)
  return room.players.filter(({ userId }) => game && roomReviews?.get(userId) === game).map(({ userId }) => userId)
}

function reopenRoom(room) {
  if (reviewingPlayers(room).length) return
  matches.delete(room)
  room.status = 'waiting'
}

function finishRoom(io, room, game) {
  closeRoomVote(io, room)
  reviews.set(room, new Map(roomMembers(room).map(({ userId }) => [userId, game])))
  for (const player of room.players) player.isReady = player.userId === room.hostUserId
  room.status = 'finished'
  reopenRoom(room)
  publishRoom(io, room)
}

function memberView(socket, room) {
  const { userId } = socket.data
  const game = reviews.get(room)?.get(userId) ?? (room.status === 'in-progress' ? matches.get(room)?.game : null)
  const seated = room.players.some((player) => player.socketId === socket.id && player.userId === userId)
  return coupGameView(game, seated ? userId : undefined)
}

function sendState(socket, room) {
  socket.emit(CoupGameEvents.STATE, { roomId: room.id, state: memberView(socket, room) })
}

function publishGame(io, room) {
  for (const member of roomMembers(room)) {
    const socket = io.sockets.get(member.socketId)
    if (socket) sendState(socket, room)
  }
}

function publishRoom(io, room) {
  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: coupRooms.toRoomDetail(room) })
  io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, coupRooms.toRoomInfo(room))
}

function publishTransition(io, room, game) {
  if (game.result) {
    cancelTimer(room)
    finishRoom(io, room, game)
  } else if (timers.get(room)?.decision !== game.decision) {
    armClock(io, room, game)
  }
  publishGame(io, room)
}

function cancelTimer(room) {
  clearTimeout(timers.get(room)?.handle)
  timers.delete(room)
}

function schedule(room, game, delay, callback) {
  cancelTimer(room)
  const { decision } = game
  const handle = setTimeout(() => {
    if (timers.get(room)?.handle !== handle || coupRooms.getRoom(room.id) !== room ||
        matches.get(room)?.game !== game || game.decision !== decision || room.status !== 'in-progress') return
    callback()
  }, delay)
  handle.unref()
  timers.set(room, { decision, handle })
}

function armClock(io, room, game) {
  schedule(room, game, Math.max(0, game.decision.endsAt - Date.now()), () => {
    if (!expireClock(io, room, game, Date.now())) armClock(io, room, game)
  })
}

function expireClock(io, room, game, now) {
  const owners = lockCoupClock(game, now)
  if (!owners) return false
  const { decisionId } = game
  schedule(room, game, GAME_TIMER_EXPIRY_DELAY_MS, () => {
    const placementsBefore = game.seats.filter(({ eliminationReason }) => eliminationReason).length
    if (!applyCoupTimeout(game, decisionId, Date.now())) return
    if (game.seats.filter(({ eliminationReason }) => eliminationReason).length > placementsBefore) closeRoomVote(io, room)
    logTransition('coup:timeout', room, undefined, game)
    publishTransition(io, room, game)
  })
  for (const member of room.players) {
    if (member.isConnected && owners.includes(member.userId)) {
      io.sockets.get(member.socketId)?.emit(GAME_TIMER_EXPIRED, { roomId: room.id, matchId: game.matchId, decisionId })
    }
  }
  publishGame(io, room)
  return true
}

function logTransition(event, room, userId, game, code, commandId) {
  logSocketEvent(event, {
    roomId: room?.id, userId, matchId: game?.matchId, decisionId: game?.decisionId,
    phase: game?.decision?.phase ?? (game?.result && 'finished'), revision: game?.revision,
    turn: game?.turn, commandId, outcome: code ? 'rejected' : 'processed', reason: code ?? game?.result?.reason,
  })
}

function registerRequest(socket, event, handler, restoreRoom) {
  // Socket handlers, departures and timer callbacks commit synchronously in receipt order.
  socket.on(event, (payload, acknowledge) => {
    const now = Date.now()
    const reply = acknowledge ?? payload
    if (typeof reply !== 'function') return
    const attached = coupRooms.getRoomBySocketId(socket.id)
    const valid = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof payload.roomId === 'string'
    const room = valid && (attached ? attached.id === payload.roomId && attached : restoreRoom?.(payload.roomId, false))
    const priorGame = matches.get(room)?.game
    const result = !valid ? { ok: false, code: 'INVALID_PAYLOAD' }
      : !room ? { ok: false, code: 'NOT_IN_ROOM' }
        : handler(room, payload, now)
    logTransition(event, room || undefined, socket.data.userId, matches.get(room)?.game ?? priorGame, result.code,
      typeof payload?.commandId === 'string' && /^[\w-]{1,128}$/.test(payload.commandId) ? payload.commandId : undefined)
    reply(result)
  })
}
