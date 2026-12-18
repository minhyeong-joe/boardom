import { randomInt, randomUUID } from 'node:crypto'
import {
  SECRET_HITLER_DEFAULT_FIRST_PRESIDENT, SECRET_HITLER_FIRST_PRESIDENT_MODES,
  SECRET_HITLER_GAME_ID, SECRET_HITLER_PLAYER_COUNTS,
  SECRET_HITLER_PACES, SECRET_HITLER_TIME_SECONDS,
} from '../../../shared/secret-hitler-room.mjs'
import { SECRET_HITLER_EXECUTIVE_FEEDBACK_MS, SECRET_HITLER_ROUND_FEEDBACK_MS, SecretHitlerGameEvents } from '../../../shared/secret-hitler-game.mjs'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { matchSeats, nextStartingSeat } from '../../realtime/rooms/seats.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { applySecretHitlerActionWithAvatars } from './avatar-unlocks.js'
import { nextSecretHitlerBotAction } from './bots.js'
import {
  advanceSecretHitlerExecutiveFeedback, advanceSecretHitlerRoundFeedback, applySecretHitlerTimeout,
  createSecretHitlerGame, secretHitlerClockOwners, secretHitlerGameView, stopSecretHitlerGame,
} from './game.js'
import { persistSecretHitlerResult } from './results.js'

const limits = { minPlayers: SECRET_HITLER_PLAYER_COUNTS[0], maxPlayers: SECRET_HITLER_PLAYER_COUNTS.at(-1) }
const games = new WeakMap()
const reviews = new WeakMap()
const botTimers = new WeakMap()
const feedbackTimers = new WeakMap()
const decisionTimers = new WeakMap()
const botDelayMs = 750
const testBotsEnabled = () => process.env.NODE_ENV !== 'production' && process.env.SECRET_HITLER_TEST_BOTS === '1'

function startIssue({ status, players, maxPlayers, hostUserId }, fillBots = false) {
  if (status !== 'waiting') return 'ROOM_UNAVAILABLE'
  if (!players.some(({ userId }) => userId === hostUserId)) return 'HOST_NOT_SEATED'
  if (fillBots ? players.length >= maxPlayers
    : players.length < limits.minPlayers || players.length > maxPlayers) return 'INVALID_PLAYER_COUNT'
  if (players.some(({ isConnected }) => !isConnected)) return 'PLAYERS_DISCONNECTED'
  if (players.some(({ userId, isReady }) => userId !== hostUserId && !isReady)) return 'PLAYERS_NOT_READY'
  return null
}

export const secretHitlerRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: SECRET_HITLER_FIRST_PRESIDENT_MODES,
  defaultFirstPlayerMode: SECRET_HITLER_DEFAULT_FIRST_PRESIDENT,
  supportsSeatOrder: true,
  gameSettings: ({ spectatorCanSeeRoles, pace }, room) => ({
    spectatorCanSeeRoles: spectatorCanSeeRoles ?? room?.spectatorCanSeeRoles ?? true,
    pace: pace ?? room?.pace ?? SECRET_HITLER_PACES[0],
  }),
  describeSettings: (room) => ({ pace: room.pace ?? SECRET_HITLER_PACES[0] }),
  detailSettings: (room) => ({
    spectatorCanSeeRoles: room.spectatorCanSeeRoles ?? true,
    startIssue: startIssue(room),
    reviewingUserIds: room.status === 'finished' ? reviewingPlayerIds(room) : [],
    testBotsEnabled: testBotsEnabled(),
    botStartIssue: testBotsEnabled() ? startIssue(room, true) : null,
  }),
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
    if (deleted) cancelDecisionClock(room)
    if (deleted || !wasPlayer || room.status !== 'in-progress' || !isLivingPlayer(room, userId)) return
    const game = games.get(room)
    if (game.executiveFeedback?.result || game.roundFeedback?.result) return
    stopSecretHitlerGame(game, 'forfeit')
    finishRoom(room)
    logGameEvent('secret-hitler:match-ended', room, userId, { game })
    return { notify: (io) => publishGame(io, room) }
  },
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, maxPlayers, firstPlayerMode, allowSpectators, spectatorCanSeeRoles, isPublic, isPrivate, password, confirmRemoveSpectators, pace } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (maxPlayers !== undefined && !SECRET_HITLER_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (firstPlayerMode !== undefined && !SECRET_HITLER_FIRST_PRESIDENT_MODES.includes(firstPlayerMode)) return null
    if (pace !== undefined && !SECRET_HITLER_PACES.includes(pace)) return null
    if ([allowSpectators, spectatorCanSeeRoles, isPublic, isPrivate].some((value) => value !== undefined && typeof value !== 'boolean')) return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return { name, maxPlayers, firstPlayerMode, allowSpectators, spectatorCanSeeRoles, isPrivate: privacy, password: privateRoom ? password : null, confirmRemoveSpectators, pace }
  },
})

export const removeAccountFromSecretHitler = handlers.removeAccountFromRooms

export function registerSecretHitlerRooms(io, resolveIdentity, acquireMembership, roomNamespaces, saveMatch) {
  registerRoomSockets(io, {
    store: secretHitlerRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces,
    onRoomResume: sendGameState,
    canSendRoomChat: (room, { userId }) => room.status !== 'in-progress' ||
      (room.players.some((player) => player.userId === userId) && isLivingPlayer(room, userId)),
    voteOptions: {
      getGame: (roomId) => {
        const room = secretHitlerRooms.getRoom(roomId)
        if (room?.status === 'in-progress') return games.get(room)
        if (room?.status === 'finished') return { phase: 'finished' }
      },
      canVote(room, userId) {
        const game = games.get(room)
        return room.status !== 'in-progress' || (!game?.executiveFeedback && !game?.roundFeedback && isLivingPlayer(room, userId))
      },
      discardGame(namespace, room) {
        const game = games.get(room)
        stopSecretHitlerGame(game, 'aborted')
        publishTransition(namespace, room, game, saveMatch)
        logGameEvent('secret-hitler:match-ended', room, undefined, { game })
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, SecretHitlerGameEvents.START, (payload, room) => startMatch(io, socket, room, payload.fillBots, saveMatch))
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
        const code = applyMatchAction(io, room, game, userId, decisionId, action, saveMatch)
        if (code) return { ok: false, code }
        return { ok: true, revision: game.revision }
      })
    },
  })
}

function startMatch(io, socket, room, fillBots = false, saveMatch) {
  if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
  if (typeof fillBots !== 'boolean') return { ok: false, code: 'INVALID_PAYLOAD' }
  if (fillBots && !testBotsEnabled()) return { ok: false, code: 'TEST_BOTS_DISABLED' }
  const issue = startIssue(room, fillBots)
  if (issue) return { ok: false, code: issue }
  const { players } = secretHitlerRooms.toRoomDetail(room)
  const bots = fillBots ? Array.from({ length: room.maxPlayers - players.length }, (_, index) => ({
    userId: `bot:${randomUUID()}`, displayName: `Bot ${index + 1}`, isBot: true,
  })) : []
  const roster = [...players, ...bots]
  const rotating = room.firstPlayerMode === 'rotating'
  const randomStarter = rotating ? undefined : roster[randomInt(roster.length)]
  const seats = matchSeats(roster, room.seatOrder)
  const startIndex = nextStartingSeat(room.lastRotatingStartIndex, seats.length)
  const firstPresidentId = (randomStarter ?? seats[startIndex]).userId
  const game = createSecretHitlerGame({ roomId: room.id, players: seats, firstPresidentId })
  if (rotating) room.lastRotatingStartIndex = startIndex
  reviews.delete(room)
  games.set(room, game)
  closeRoomVote(io, room)
  room.status = 'in-progress'
  publishRoom(io, room)
  publishTransition(io, room, game, saveMatch)
  return { ok: true, matchId: game.matchId }
}

function isLivingPlayer(room, userId) {
  return games.get(room)?.seats.some((seat) => seat.userId === userId && seat.alive) ?? false
}

function finishRoom(room) {
  cancelDecisionClock(room)
  clearTimeout(botTimers.get(room))
  botTimers.delete(room)
  clearTimeout(feedbackTimers.get(room))
  feedbackTimers.delete(room)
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

function reviewingPlayerIds(room) {
  const game = games.get(room)
  const roomReviews = reviews.get(room)
  if (!game || !roomReviews) return []
  return room.players.filter(({ userId }) => roomReviews.get(userId) === game).map(({ userId }) => userId)
}

function reopenRoom(room) {
  if (reviewingPlayerIds(room).length) return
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
  const revealRoles = room.allowSpectators && room.spectatorCanSeeRoles !== false &&
    room.spectators.some((spectator) => spectator.userId === userId)
  return secretHitlerGameView(game, seated ? userId : undefined, { revealRoles })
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

function publishTransition(io, room, game, saveMatch) {
  syncDecisionClock(io, room, game, saveMatch)
  if (game.result) {
    void persistSecretHitlerResult(game, saveMatch)
    closeRoomVote(io, room)
    finishRoom(room)
    publishRoom(io, room)
  }
  publishGame(io, room)
  if (game.executiveFeedback || game.roundFeedback) scheduleFeedback(io, room, game, saveMatch)
  else if (!game.result) scheduleBotAction(io, room, game, saveMatch)
}

function applyMatchAction(io, room, game, userId, decisionId, action, saveMatch) {
  if (expireDecision(io, room, game, saveMatch)) return 'TIME_EXPIRED'
  const executing = game.power === 'execution'
  const code = applySecretHitlerActionWithAvatars(game, userId, decisionId, action)
  if (code) return code
  // Refresh the end-early electorate when an execution changes who can vote.
  if (executing) closeRoomVote(io, room)
  publishTransition(io, room, game, saveMatch)
}

function cancelDecisionClock(room) {
  clearTimeout(decisionTimers.get(room))
  decisionTimers.delete(room)
  const game = games.get(room)
  if (game) delete game.timer
}

function scheduleDecisionClock(room, game, clock, delay, callback) {
  const timer = setTimeout(() => {
    if (decisionTimers.get(room) !== timer || secretHitlerRooms.getRoom(room.id) !== room ||
        games.get(room) !== game || game.timer !== clock || room.status !== 'in-progress') return
    callback()
  }, delay)
  decisionTimers.set(room, timer)
  timer.unref()
}

function syncDecisionClock(io, room, game, saveMatch) {
  const seconds = room.pace === 'timed' ? SECRET_HITLER_TIME_SECONDS[game.phase] : undefined
  if (!seconds) return cancelDecisionClock(room)
  if (game.timer?.decisionId === game.decisionId) return
  cancelDecisionClock(room)
  const durationMs = seconds * 1000
  const clock = { decisionId: game.decisionId, durationMs, endsAt: Date.now() + durationMs }
  game.timer = clock
  const arm = () => scheduleDecisionClock(room, game, clock, Math.max(0, clock.endsAt - Date.now()), () => {
    if (!expireDecision(io, room, game, saveMatch)) arm()
  })
  arm()
}

function expireDecision(io, room, game, saveMatch) {
  const clock = game.timer
  if (!clock) return false
  if (clock.expired) return true
  if (Date.now() < clock.endsAt) return false

  clock.expired = true
  clearTimeout(decisionTimers.get(room))
  scheduleDecisionClock(room, game, clock, GAME_TIMER_EXPIRY_DELAY_MS, () => {
    const executing = game.power === 'execution'
    const code = applySecretHitlerTimeout(game)
    if (!code && executing) closeRoomVote(io, room)
    logGameEvent('secret-hitler:timeout', room, undefined, { game, code })
    publishTransition(io, room, game, saveMatch)
  })
  const owners = new Set(secretHitlerClockOwners(game))
  for (const member of room.players) {
    if (member.isConnected && owners.has(member.userId)) {
      io.sockets.get(member.socketId)?.emit(GAME_TIMER_EXPIRED, { roomId: room.id })
    }
  }
  return true
}

function scheduleFeedback(io, room, game, saveMatch) {
  if (feedbackTimers.has(room)) return
  const duration = game.executiveFeedback ? SECRET_HITLER_EXECUTIVE_FEEDBACK_MS[game.power]
    : SECRET_HITLER_ROUND_FEEDBACK_MS[game.roundFeedback.event]
  const timer = setTimeout(() => {
    if (feedbackTimers.get(room) !== timer) return
    feedbackTimers.delete(room)
    if (secretHitlerRooms.getRoom(room.id) !== room || games.get(room) !== game || room.status !== 'in-progress') return
    if (advanceSecretHitlerExecutiveFeedback(game) || advanceSecretHitlerRoundFeedback(game)) publishTransition(io, room, game, saveMatch)
  }, duration)
  feedbackTimers.set(room, timer)
  timer.unref()
}

function scheduleBotAction(io, room, game, saveMatch) {
  if (botTimers.has(room) || !nextSecretHitlerBotAction(game)) return
  const timer = setTimeout(() => {
    botTimers.delete(room)
    if (secretHitlerRooms.getRoom(room.id) !== room || games.get(room) !== game || room.status !== 'in-progress') return
    const move = nextSecretHitlerBotAction(game)
    if (!move) return
    const { userId, action } = move
    const code = applyMatchAction(io, room, game, userId, game.decisionId, action, saveMatch)
    logGameEvent('secret-hitler:bot-action', room, userId, { game, code, actionType: action.type })
  }, botDelayMs)
  botTimers.set(room, timer)
  timer.unref()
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
