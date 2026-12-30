import { randomInt, randomUUID } from 'node:crypto'
import { starterAvatarIds } from '../../../shared/avatars.mjs'
import { ExplodingKittensGameEvents } from '../../../shared/exploding-kittens-game.mjs'
import {
  EXPLODING_KITTENS_FIRST_PLAYER_MODES, EXPLODING_KITTENS_GAME_ID, EXPLODING_KITTENS_PACES, EXPLODING_KITTENS_PLAYER_COUNTS,
} from '../../../shared/exploding-kittens-room.mjs'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { persistRankedResult } from '../../matches/ranked.js'
import { matchSeats, nextStartingSeat } from '../../realtime/rooms/seats.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import {
  advanceExplodingKittensFeedback, applyExplodingKittensAction, createExplodingKittensGame, departExplodingKittensGame,
  expireExplodingKittensChoice, explodingKittensView, lockExplodingKittensClock, stopExplodingKittensGame,
} from './game.js'
import { chooseKittensBotAction } from './bots.js'

const limits = { minPlayers: EXPLODING_KITTENS_PLAYER_COUNTS[0], maxPlayers: EXPLODING_KITTENS_PLAYER_COUNTS.at(-1) }
const matches = new WeakMap()
const reviews = new WeakMap()
const timers = new WeakMap()
const botTimers = new WeakMap()
const watchedSeats = new WeakMap()
const testBotsEnabled = () => process.env.NODE_ENV !== 'production' &&
  (process.env.NODE_ENV === 'development' || process.env.EXPLODING_KITTENS_TEST_BOTS === '1')

function startIssue(room, fillBots = false) {
  if (room.status !== 'waiting') return 'ROOM_UNAVAILABLE'
  if (!room.players.some(({ userId }) => userId === room.hostUserId)) return 'HOST_NOT_SEATED'
  if (fillBots ? room.players.length >= room.maxPlayers
    : room.players.length < limits.minPlayers || room.players.length > room.maxPlayers) return 'INVALID_PLAYER_COUNT'
  if (room.players.some(({ isConnected }) => !isConnected)) return 'PLAYERS_DISCONNECTED'
  if (room.players.some(({ userId, isReady }) => userId !== room.hostUserId && !isReady)) return 'PLAYERS_NOT_READY'
  return null
}

function reviewingPlayers(room) {
  const game = matches.get(room)?.game
  const roomReviews = reviews.get(room)
  return room.players.filter(({ userId }) => game && roomReviews?.get(userId) === game).map(({ userId }) => userId)
}

export const explodingKittensRooms = createRoomStore({
  ...limits,
  defaultMaxPlayers: limits.maxPlayers,
  firstPlayerModes: EXPLODING_KITTENS_FIRST_PLAYER_MODES,
  supportsSeatOrder: true,
  gameSettings: ({ pace }, room) => ({ pace: pace ?? room?.pace ?? EXPLODING_KITTENS_PACES[0] }),
  describeSettings: (room) => {
    const count = room.status === 'waiting' ? room.players.length : matches.get(room)?.game.seats.length ?? room.players.length
    return { pace: room.pace, deckBracket: count < 2 ? null : count <= 3 ? 'paw' : count <= 7 ? 'plain' : 'all' }
  },
  detailSettings: (room) => ({
    startIssue: startIssue(room),
    testBotsEnabled: testBotsEnabled(),
    botStartIssue: testBotsEnabled() ? startIssue(room, true) : null,
    reviewingUserIds: room.status === 'finished' ? reviewingPlayers(room) : [],
  }),
})

function parseSettings(payload, room) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const { name, maxPlayers, firstPlayerMode, pace, isPublic, isPrivate, password, allowSpectators, confirmRemoveSpectators } = payload
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
  if (maxPlayers !== undefined && !EXPLODING_KITTENS_PLAYER_COUNTS.includes(maxPlayers)) return null
  if (firstPlayerMode !== undefined && !EXPLODING_KITTENS_FIRST_PLAYER_MODES.includes(firstPlayerMode)) return null
  if (pace !== undefined && !EXPLODING_KITTENS_PACES.includes(pace)) return null
  if ([isPublic, isPrivate, allowSpectators, confirmRemoveSpectators].some(value => value !== undefined && typeof value !== 'boolean')) return null
  if (isPublic !== undefined && isPublic === isPrivate) return null
  if (password !== undefined && typeof password !== 'string') return null
  const privacy = isPublic === undefined ? isPrivate : !isPublic
  const privateRoom = privacy ?? room?.isPrivate ?? false
  if (privateRoom && !(password ?? room?.password)?.trim()) return null
  return {
    name, maxPlayers, firstPlayerMode, pace, allowSpectators, confirmRemoveSpectators,
    isPrivate: privacy, password: privateRoom ? password : null,
  }
}

function logSocketEvent(event, details) {
  console.info(JSON.stringify({ timestamp: new Date().toISOString(), gameId: EXPLODING_KITTENS_GAME_ID, event, ...details }))
}

function logTransition(event, room, userId, game, code, commandId) {
  logSocketEvent(event, {
    roomId: room?.id, userId, matchId: game?.matchId, decisionId: game?.decisionId, commandId,
    phase: game?.decision?.phase ?? (game?.result && 'finished'), turn: game?.turn, revision: game?.revision,
    outcome: code ? 'rejected' : 'processed', reason: code ?? game?.result?.reason,
  })
}

function reopenRoom(room) {
  if (room.status === 'finished' && !reviewingPlayers(room).length) {
    matches.delete(room)
    room.status = 'waiting'
  }
}

const handlers = createRoomHandlers(explodingKittensRooms, {
  ...limits, parseSettings, logSocketEvent, acknowledgeUpdates: true, acknowledgeRoles: true,
  onRoomJoin(socket, room) {
    if (room.status === 'finished') reviews.get(room).set(socket.data.userId, matches.get(room).game)
    sendState(socket, room)
  },
  handleGameDeparture(room, { deleted, wasPlayer, userId }) {
    if (deleted) {
      cancelTimer(room)
      cancelBotTimers(room)
      matches.delete(room)
      reviews.delete(room)
      watchedSeats.delete(room)
      return
    }
    watchedSeats.get(room)?.delete(userId)
    reviews.get(room)?.delete(userId)
    if (room.status === 'finished') reopenRoom(room)
    const game = matches.get(room)?.game
    if (!wasPlayer || room.status !== 'in-progress') return
    const changed = departExplodingKittensGame(game, userId, Date.now())
    const finalExplosion = game.decision?.beat === 'explode' && game.seats.filter(seat => !seat.placement).length === 1
    if (!room.players.length && game.seats.some(seat => seat.isBot) && !game.result && !finalExplosion) stopExplodingKittensGame(game)
    else if (!changed) return
    logTransition('exploding-kittens:departure', room, userId, game)
    return { notify: io => publishTransition(io, room, game) }
  },
})

export const removeAccountFromExplodingKittens = handlers.removeAccountFromRooms

export function registerExplodingKittensRooms(io, resolveIdentity, acquireMembership, roomNamespaces, saveMatch) {
  registerRoomSockets(io, {
    store: explodingKittensRooms, handlers, resolveIdentity, acquireMembership, roomNamespaces, logSocketEvent,
    onRoomResume: sendState,
    onRoomPresenceChange: refreshExplodingKittensPlayers,
    canSendRoomChat: (room, member) => room.status !== 'in-progress' || room.players.includes(member),
    voteOptions: {
      getGame(roomId) {
        const room = explodingKittensRooms.getRoom(roomId)
        return room?.status === 'finished' ? { phase: 'finished' } : matches.get(room)?.game
      },
      canVote(room, userId) {
        if (room.status !== 'in-progress') return true
        const { game } = matches.get(room)
        const living = game.seats.filter(seat => !seat.placement)
        return living.length > 1 && (game.seats.some(seat => seat.isBot) || living.some(seat => seat.userId === userId))
      },
      discardGame(namespace, room) {
        const { game } = matches.get(room)
        if (!stopExplodingKittensGame(game)) return
        logTransition('exploding-kittens:end-early', room, undefined, game)
        publishTransition(namespace, room, game)
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, ExplodingKittensGameEvents.START, (room, payload, now) => startMatch(io, socket, room, now, payload.fillBots, saveMatch))
      registerRequest(socket, ExplodingKittensGameEvents.REQUEST_STATE, room => ({
        ok: true, roomId: room.id, state: memberView(socket, room),
      }), restoreRoom)
      registerRequest(socket, ExplodingKittensGameEvents.ACTION, (room, payload, now) => applyCommand(io, socket, room, payload, now))
      registerRequest(socket, ExplodingKittensGameEvents.WATCH_PLAYER, (room, payload) => watchPlayer(socket, room, payload))
    },
  })
}

function startMatch(io, socket, room, now, fillBots = false, saveMatch) {
  if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
  if (typeof fillBots !== 'boolean') return { ok: false, code: 'INVALID_PAYLOAD' }
  if (fillBots && !testBotsEnabled()) return { ok: false, code: 'TEST_BOTS_DISABLED' }
  const issue = startIssue(room, fillBots)
  if (issue) return { ok: false, code: issue }
  const { players } = explodingKittensRooms.toRoomDetail(room)
  const bots = fillBots ? Array.from({ length: room.maxPlayers - players.length }, (_, index) => ({
    userId: `bot:${randomUUID()}`, displayName: `Bot ${index + 1}`,
    avatarId: starterAvatarIds[(index + 1) % starterAvatarIds.length], isBot: true,
  })) : []
  const roster = [...players, ...bots]
  const rotating = room.firstPlayerMode === 'rotating'
  const randomStarter = rotating ? undefined : roster[randomInt(roster.length)]
  const seats = matchSeats(roster, room.seatOrder)
  const rotationKey = fillBots ? 'lastBotRotatingStartIndex' : 'lastRotatingStartIndex'
  const startIndex = nextStartingSeat(room[rotationKey], seats.length)
  const game = createExplodingKittensGame({
    roomId: room.id, players: seats, firstPlayerId: (randomStarter ?? seats[startIndex]).userId, pace: room.pace, now,
  })
  if (rotating) room[rotationKey] = startIndex
  reviews.delete(room)
  watchedSeats.delete(room)
  matches.set(room, { game, saveMatch, accepted: new Map() })
  closeRoomVote(io, room)
  room.status = 'in-progress'
  publishRoom(io, room)
  publishTransition(io, room, game)
  return { ok: true, matchId: game.matchId, revision: game.revision }
}

function commandSignature(action) {
  switch (action?.type) {
    case 'play-card': return JSON.stringify([action.type, action.cardId, action.targetId])
    case 'play-combo': return JSON.stringify([action.type, action.combo, action.cardIds, action.targetId, action.wanted, action.feralAs])
    case 'nope':
    case 'give-favor':
    case 'take-discard': return JSON.stringify([action.type, action.cardId])
    case 'reorder': return JSON.stringify([action.type, action.cardIds])
    case 'insert': return JSON.stringify([action.type, action.position])
    default: return action?.type
  }
}

function applyCommand(io, socket, room, { matchId, decisionId, commandId, action }, now) {
  const { userId } = socket.data
  if (action?.type === 'return-to-waiting') {
    const roomReviews = reviews.get(room)
    if (roomReviews?.get(userId)?.matchId !== matchId || !roomReviews?.has(userId)) return { ok: false, code: 'STALE_MATCH' }
    roomReviews.delete(userId)
    reopenRoom(room)
    publishRoom(io, room)
    publishGame(io, room)
    return { ok: true }
  }
  const match = matches.get(room)
  if (!match || match.game.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
  if (!room.players.some(player => player.socketId === socket.id && player.isConnected)) return { ok: false, code: 'NOT_A_PLAYER' }
  if (!Number.isSafeInteger(decisionId) || typeof commandId !== 'string' || !commandId.trim() || commandId.length > 128) {
    return { ok: false, code: 'INVALID_PAYLOAD' }
  }
  const { game, accepted } = match
  const key = JSON.stringify([userId, commandId])
  const prior = accepted.get(key)
  if (prior) {
    return prior.decisionId === decisionId && prior.signature === commandSignature(action)
      ? { ok: true, revision: prior.revision }
      : { ok: false, code: 'COMMAND_ID_REUSED' }
  }
  const issue = applyExplodingKittensAction(game, userId, decisionId, action, now)
  if (issue) {
    if (issue === 'TIME_EXPIRED') expireClock(io, room, game, now)
    return { ok: false, code: issue }
  }
  accepted.set(key, { decisionId, signature: commandSignature(action), revision: game.revision })
  publishTransition(io, room, game)
  return { ok: true, revision: game.revision }
}

function memberView(socket, room) {
  const { userId } = socket.data
  const game = reviews.get(room)?.get(userId) ?? (room.status === 'in-progress' ? matches.get(room)?.game : null)
  const seated = room.players.some(player => player.socketId === socket.id && player.userId === userId)
  const watched = room.spectators.some(member => member.socketId === socket.id && member.userId === userId)
    ? watchedSeats.get(room)?.get(userId) : undefined
  return explodingKittensView(game, seated ? userId : undefined, room.players.map(player => ({
    userId: player.userId, displayName: player.username, avatarId: player.avatarId, isConnected: player.isConnected,
  })), watched?.matchId === game?.matchId ? watched?.userId : undefined)
}

function watchPlayer(socket, room, { matchId, userId: targetId }) {
  const { userId } = socket.data
  if (!room.spectators.some(member => member.socketId === socket.id && member.userId === userId)) {
    return { ok: false, code: 'NOT_A_SPECTATOR' }
  }
  const game = matches.get(room)?.game
  if (!game || game.matchId !== matchId || game.result) return { ok: false, code: 'STALE_MATCH' }
  if (targetId !== null && !game.seats.some(seat => seat.userId === targetId && !seat.placement)) {
    return { ok: false, code: 'INVALID_PLAYER' }
  }
  const watchers = watchedSeats.get(room) ?? new Map()
  if (targetId === null) watchers.delete(userId)
  else watchers.set(userId, { matchId, userId: targetId })
  watchedSeats.set(room, watchers)
  sendState(socket, room)
  return { ok: true }
}

function sendState(socket, room) {
  socket.emit(ExplodingKittensGameEvents.STATE, { roomId: room.id, state: memberView(socket, room) })
}

function publishGame(io, room) {
  for (const member of roomMembers(room)) {
    const socket = io.sockets.get(member.socketId)
    if (socket) sendState(socket, room)
  }
}

export function refreshExplodingKittensPlayers(io, room) {
  const game = matches.get(room)?.game
  if (!game) return
  game.revision++
  publishGame(io, room)
}

function publishRoom(io, room) {
  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: explodingKittensRooms.toRoomDetail(room) })
  io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, explodingKittensRooms.toRoomInfo(room))
}

function publishTransition(io, room, game) {
  if (game.result) {
    cancelTimer(room)
    cancelBotTimers(room)
    watchedSeats.delete(room)
    closeRoomVote(io, room)
    reviews.set(room, new Map(roomMembers(room).map(({ userId }) => [userId, game])))
    for (const player of room.players) player.isReady = player.userId === room.hostUserId
    persistRankedResult(game, EXPLODING_KITTENS_GAME_ID, matches.get(room).saveMatch)
    room.status = 'finished'
    reopenRoom(room)
    publishRoom(io, room)
  } else {
    if (game.decision.beat === 'explode') closeRoomVote(io, room)
    if (timers.get(room)?.decision !== game.decision) armClock(io, room, game)
    if (game.seats.some(seat => seat.isBot)) scheduleBots(io, room, game)
  }
  publishGame(io, room)
}

function cancelBotTimers(room) {
  const batch = botTimers.get(room)
  if (!batch) return
  for (const handle of batch.handles) clearTimeout(handle)
  botTimers.delete(room)
}

function scheduleBots(io, room, game) {
  const { decision } = game
  if (decision.expired || botTimers.get(room)?.decision === decision) return
  cancelBotTimers(room)
  const batch = { decision, handles: new Set() }
  botTimers.set(room, batch)
  for (const seat of game.seats) {
    if (!seat.isBot || seat.placement) continue
    const view = explodingKittensView(game, seat.userId)
    if (!view.choice || (view.choice.type === 'reaction' && view.choice.passed)) continue
    const delay = 650 + randomInt(751)
    if (decision.endsAt !== null && Date.now() + delay >= decision.endsAt) continue
    const handle = setTimeout(() => {
      batch.handles.delete(handle)
      if (botTimers.get(room) !== batch || explodingKittensRooms.getRoom(room.id) !== room ||
          matches.get(room)?.game !== game || room.status !== 'in-progress' || game.decision !== decision) return
      const latest = explodingKittensView(game, seat.userId)
      const action = chooseKittensBotAction(latest, seat.userId, randomInt)
      if (!action) return
      const now = Date.now()
      const issue = applyExplodingKittensAction(game, seat.userId, decision.id, action, now)
      logTransition('exploding-kittens:bot-action', room, seat.userId, game, issue)
      if (!issue) publishTransition(io, room, game)
      else if (issue === 'TIME_EXPIRED') expireClock(io, room, game, now)
    }, delay)
    handle.unref()
    batch.handles.add(handle)
  }
}

function cancelTimer(room) {
  clearTimeout(timers.get(room)?.handle)
  timers.delete(room)
}

function schedule(room, game, delay, callback) {
  cancelTimer(room)
  const { decision } = game
  const handle = setTimeout(() => {
    if (timers.get(room)?.handle !== handle || explodingKittensRooms.getRoom(room.id) !== room ||
        matches.get(room)?.game !== game || game.decision !== decision || room.status !== 'in-progress') return
    callback()
  }, delay)
  handle.unref()
  timers.set(room, { decision, handle })
}

function armClock(io, room, game) {
  const { id, phase, endsAt } = game.decision
  if (endsAt === null) return cancelTimer(room)
  schedule(room, game, Math.max(0, endsAt - Date.now()), () => {
    const now = Date.now()
    if (phase === 'feedback') {
      if (advanceExplodingKittensFeedback(game, id, now)) publishTransition(io, room, game)
      else armClock(io, room, game)
    } else if (!expireClock(io, room, game, now)) armClock(io, room, game)
  })
}

function expireClock(io, room, game, now) {
  const owners = lockExplodingKittensClock(game, now)
  if (!owners) return false
  cancelBotTimers(room)
  const { decisionId } = game
  schedule(room, game, GAME_TIMER_EXPIRY_DELAY_MS, () => {
    if (!expireExplodingKittensChoice(game, decisionId, Date.now())) return
    logTransition('exploding-kittens:timeout', room, undefined, game)
    publishTransition(io, room, game)
  })
  if (game.decision.phase !== 'reaction') {
    for (const member of room.players) {
      if (member.isConnected && owners.includes(member.userId)) {
        io.sockets.get(member.socketId)?.emit(GAME_TIMER_EXPIRED, { roomId: room.id, matchId: game.matchId, decisionId })
      }
    }
  }
  publishGame(io, room)
  return true
}

function registerRequest(socket, event, handler, restoreRoom) {
  // Socket inputs, scheduled transitions and departures commit synchronously in receipt order.
  socket.on(event, (payload, acknowledge) => {
    const now = Date.now()
    const reply = acknowledge ?? payload
    if (typeof reply !== 'function') return
    const attached = explodingKittensRooms.getRoomBySocketId(socket.id)
    const valid = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof payload.roomId === 'string'
    const room = valid && (attached ? attached.id === payload.roomId && attached : restoreRoom?.(payload.roomId, false))
    const priorGame = matches.get(room)?.game
    const result = !valid ? { ok: false, code: 'INVALID_PAYLOAD' }
      : !room ? { ok: false, code: 'NOT_IN_ROOM' } : handler(room, payload, now)
    logTransition(event, room || undefined, socket.data.userId, matches.get(room)?.game ?? priorGame, result.code,
      typeof payload?.commandId === 'string' && /^[\w-]{1,128}$/.test(payload.commandId) ? payload.commandId : undefined)
    reply(result)
  })
}
