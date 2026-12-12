import {
  SECRET_HITLER_DEFAULT_FIRST_PRESIDENT, SECRET_HITLER_FIRST_PRESIDENT_MODES,
  SECRET_HITLER_GAME_ID, SECRET_HITLER_PLAYER_COUNTS,
} from '../../../shared/secret-hitler-room.mjs'
import { SecretHitlerGameEvents } from '../../../shared/secret-hitler-game.mjs'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { applySecretHitlerAction, createSecretHitlerGame, secretHitlerGameView, stopSecretHitlerGame } from './game.js'

const limits = { minPlayers: SECRET_HITLER_PLAYER_COUNTS[0], maxPlayers: SECRET_HITLER_PLAYER_COUNTS.at(-1) }
const games = new WeakMap()
const reviews = new WeakMap()

function startIssue({ status, players, maxPlayers, hostUserId }) {
  if (status !== 'waiting') return 'ROOM_UNAVAILABLE'
  if (!players.some(({ userId }) => userId === hostUserId)) return 'HOST_NOT_SEATED'
  if (players.length < limits.minPlayers || players.length > maxPlayers) return 'INVALID_PLAYER_COUNT'
  if (players.some(({ isConnected }) => !isConnected)) return 'PLAYERS_DISCONNECTED'
  if (players.some(({ userId, isReady }) => userId !== hostUserId && !isReady)) return 'PLAYERS_NOT_READY'
  return null
}

export const secretHitlerRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: SECRET_HITLER_FIRST_PRESIDENT_MODES,
  defaultFirstPlayerMode: SECRET_HITLER_DEFAULT_FIRST_PRESIDENT,
  detailSettings: (room) => ({ startIssue: startIssue(room) }),
})

const handlers = createRoomHandlers(secretHitlerRooms, {
  ...limits,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
  onRoomJoin(socket, room) {
    if (room.status === 'finished') reviews.get(room).set(socket.data.userId, games.get(room))
    sendGameState(socket, room)
  },
  handleGameDeparture(room, { deleted, wasPlayer, userId }) {
    reviews.get(room)?.delete(userId)
    if (room.status === 'finished') reopenRoom(room)
    if (deleted || !wasPlayer || room.status !== 'in-progress' || !isLivingPlayer(room, userId)) return
    const game = games.get(room)
    stopSecretHitlerGame(game, 'forfeit')
    finishRoom(room)
    logGameEvent('secret-hitler:match-ended', room, userId, { game })
    return { notify: (io) => publishGame(io, room) }
  },
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, maxPlayers, firstPlayerMode, allowSpectators, isPublic, isPrivate, password, confirmRemoveSpectators } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (maxPlayers !== undefined && !SECRET_HITLER_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (firstPlayerMode !== undefined && !SECRET_HITLER_FIRST_PRESIDENT_MODES.includes(firstPlayerMode)) return null
    if ([allowSpectators, isPublic, isPrivate].some((value) => value !== undefined && typeof value !== 'boolean')) return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return { name, maxPlayers, firstPlayerMode, allowSpectators, isPrivate: privacy, password: privateRoom ? password : null, confirmRemoveSpectators }
  },
})

export const removeAccountFromSecretHitler = handlers.removeAccountFromRooms

export function registerSecretHitlerRooms(io, resolveIdentity, acquireMembership, roomNamespaces) {
  registerRoomSockets(io, {
    store: secretHitlerRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces,
    onRoomResume: sendGameState,
    voteOptions: {
      getGame: (roomId) => {
        const room = secretHitlerRooms.getRoom(roomId)
        if (room?.status === 'in-progress') return games.get(room)
        if (room?.status === 'finished') return { phase: 'finished' }
      },
      canVote: (room, userId) => room.status !== 'in-progress' || isLivingPlayer(room, userId),
      discardGame(namespace, room) {
        const game = games.get(room)
        stopSecretHitlerGame(game, 'aborted')
        publishTransition(namespace, room, game)
        logGameEvent('secret-hitler:match-ended', room, undefined, { game })
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, SecretHitlerGameEvents.START, (_payload, room) => startMatch(io, socket, room))
      registerRequest(socket, SecretHitlerGameEvents.REQUEST_STATE, ({ roomId }, room) => {
        const membership = room ?? restoreRoom(roomId, false)
        if (!membership) return { ok: false, code: 'NOT_IN_ROOM' }
        return { ok: true, roomId, state: viewForMember(membership, socket.data.userId) }
      }, { allowRestore: true })
      registerRequest(socket, SecretHitlerGameEvents.ACTION, (payload, room) => {
        const { matchId, decisionId, action } = payload
        const { userId } = socket.data
        if (action?.type === 'return-to-waiting') return returnToWaiting(io, room, userId, matchId)
        const game = games.get(room)
        if (!game || game.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
        if (!room.players.some(({ socketId }) => socketId === socket.id)) return { ok: false, code: 'NOT_A_PLAYER' }
        const executing = game.power === 'execution'
        const code = applySecretHitlerAction(game, userId, decisionId, action)
        if (code) return { ok: false, code }
        // Refresh the end-early electorate when an execution changes who can vote.
        if (executing) closeRoomVote(io, room)
        publishTransition(io, room, game)
        return { ok: true, revision: game.revision }
      })
    },
  })
}

function startMatch(io, socket, room) {
  if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
  const issue = startIssue(room)
  if (issue) return { ok: false, code: issue }
  const { players } = secretHitlerRooms.toRoomDetail(room)
  const seats = players.map(({ userId }) => userId)
  const firstPresidentId = room.firstPlayerMode === 'rotating' ? rotatingPresident(room, seats) : undefined
  const game = createSecretHitlerGame({ roomId: room.id, players, firstPresidentId })
  const index = seats.indexOf(game.firstPresidentId)
  room.previousStartingOrder = [...seats.slice(index), ...seats.slice(0, index)]
  reviews.delete(room)
  games.set(room, game)
  closeRoomVote(io, room)
  room.status = 'in-progress'
  publishRoom(io, room)
  publishGame(io, room)
  return { ok: true, matchId: game.matchId }
}

function rotatingPresident(room, seats) {
  const [previousPresident, ...previousSuccessors] = room.previousStartingOrder ?? []
  const index = seats.indexOf(previousPresident)
  if (index !== -1) return seats[(index + 1) % seats.length]
  return previousSuccessors.find((userId) => seats.includes(userId)) ?? room.hostUserId
}

function isLivingPlayer(room, userId) {
  return games.get(room)?.seats.some((seat) => seat.userId === userId && seat.alive) ?? false
}

function finishRoom(room) {
  const game = games.get(room)
  const roomReviews = reviews.get(room) ?? new Map()
  for (const member of roomMembers(room)) {
    if (!roomReviews.has(member.userId)) roomReviews.set(member.userId, game)
  }
  reviews.set(room, roomReviews)
  for (const player of room.players) player.isReady = player.userId === room.hostUserId
  room.status = 'finished'
  reopenRoom(room)
}

function reopenRoom(room) {
  const game = games.get(room)
  if (room.players.some(({ userId }) => reviews.get(room)?.get(userId) === game)) return
  games.delete(room)
  room.status = 'waiting'
}

function returnToWaiting(io, room, userId, matchId) {
  const roomReviews = reviews.get(room)
  const review = roomReviews?.get(userId)
  if (!review || review.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
  roomReviews.delete(userId)
  if (room.status === 'finished') reopenRoom(room)
  publishRoom(io, room)
  publishGame(io, room)
  return { ok: true }
}

function viewForMember(room, userId) {
  const game = reviews.get(room)?.get(userId) ?? (room.status === 'in-progress' ? games.get(room) : null)
  const seated = room.players.some((player) => player.userId === userId)
  return secretHitlerGameView(game, seated ? userId : undefined)
}

function sendGameState(socket, room) {
  socket.emit(SecretHitlerGameEvents.STATE, { roomId: room.id, state: viewForMember(room, socket.data.userId) })
}

function publishGame(io, room) {
  for (const member of roomMembers(room)) {
    const socket = io.sockets.get(member.socketId)
    if (socket) sendGameState(socket, room)
  }
}

function publishRoom(io, room) {
  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: secretHitlerRooms.toRoomDetail(room) })
  io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, secretHitlerRooms.toRoomInfo(room))
}

function publishTransition(io, room, game) {
  if (game.result) {
    closeRoomVote(io, room)
    finishRoom(room)
    publishRoom(io, room)
  }
  publishGame(io, room)
}

function logGameEvent(event, room, userId, { game, code, actionType } = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(), gameId: SECRET_HITLER_GAME_ID, event, roomId: room?.id,
    actor: { userId }, outcome: code ? 'rejected' : 'processed', reason: code ?? game?.result?.reason, actionType,
    matchId: game?.matchId, decisionId: game?.decisionId, revision: game?.revision,
    round: game?.round, phase: game?.phase, electionTracker: game?.electionTracker, policies: game?.policies,
  }))
}

function registerRequest(socket, event, handler, { allowRestore = false } = {}) {
  socket.on(event, (payload, acknowledge) => {
    const reply = acknowledge ?? payload
    if (typeof reply !== 'function') return
    const room = secretHitlerRooms.getRoomBySocketId(socket.id)
    const previousGame = games.get(room)
    const valid = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof payload.roomId === 'string'
    let result
    if (!valid) result = { ok: false, code: 'INVALID_PAYLOAD' }
    else if (room ? room.id !== payload.roomId : !allowRestore) result = { ok: false, code: 'NOT_IN_ROOM' }
    else result = handler(payload, room)
    const membership = room ?? secretHitlerRooms.getRoomBySocketId(socket.id)
    logGameEvent(event, membership, socket.data.userId, {
      game: games.get(membership) ?? previousGame, code: result.code,
      actionType: event === SecretHitlerGameEvents.ACTION && result.ok ? payload.action.type : undefined,
    })
    reply(result)
  })
}
