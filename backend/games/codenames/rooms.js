import {
  CODENAMES_FIRST_TURNS, CODENAMES_PLAYER_COUNTS, CODENAMES_STARTED_EVENT, CODENAMES_TEAMS, CODENAMES_WORD_LANGUAGES,
  CODENAMES_WAITING_EVENT, codenamesAutomatedTeam, codenamesStartIssue, codenamesTeamCapacity,
  CODENAMES_PACES, CODENAMES_TIME_SECONDS,
} from '../../../shared/codenames-room.mjs'
import { CodenamesGameEvents, CodenamesSpymasterChatEvents } from '../../../shared/codenames-game.mjs'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { appendChatEntry, chatHistory, publishChatEntry, sendChatMessage } from '../../realtime/rooms/chat.js'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { advanceCodenamesGame, applyCodenamesAction, codenamesClockOwners, codenamesGameView, createCodenamesGame, finishCodenamesGame, resolveCodenamesTimeout } from './game.js'
import { persistCodenamesResult } from './results.js'

const minPlayers = CODENAMES_PLAYER_COUNTS[0]
const maxPlayers = CODENAMES_PLAYER_COUNTS.at(-1)
const limits = { minPlayers, maxPlayers }
// The shared role switch creates a new member object. Returning from spectating
// therefore starts with a clean team and spymaster preference.
const teamPreferences = new WeakMap()
const playerDetails = (player) => teamPreferences.get(player) ?? { team: null, wantsSpymaster: false }
const games = new WeakMap()
const spymasterChats = new WeakMap()
const matchReviews = new WeakMap()
const transitions = new WeakMap()
const duetTestEnabled = () => process.env.NODE_ENV !== 'production' && process.env.CODENAMES_TEST_DUET === '1'
const transitionDelaysMs = {
  'automated-turn': 900,
  resolving: 950,
  revealing: 800,
}
// Include the outcome clip duration plus a short beat before the results.
const terminalRevealDelaysMs = { success: 3500, failure: 1550 }

export const codenamesRooms = createRoomStore({
  ...limits,
  firstPlayerModes: CODENAMES_FIRST_TURNS,
  defaultFirstPlayerMode: 'randomized',
  defaultMaxPlayers: maxPlayers,
  hostReadyByDefault: false,
  gameSettings: ({ wordLanguage, pace, spectatorCanSeeRoles }, room) => ({
    wordLanguage: wordLanguage ?? room?.wordLanguage ?? 'en', pace: pace ?? room?.pace ?? CODENAMES_PACES[0],
    spectatorCanSeeRoles: spectatorCanSeeRoles ?? room?.spectatorCanSeeRoles ?? true,
  }),
  describeSettings: (room) => ({ wordLanguage: room.wordLanguage, pace: room.pace ?? CODENAMES_PACES[0] }),
  playerDetails,
  detailSettings: (room) => ({
    spectatorCanSeeRoles: room.spectatorCanSeeRoles ?? true,
    duetTestEnabled: duetTestEnabled(),
    reviewingUserIds: [...(matchReviews.get(room)?.keys() ?? [])],
  }),
})

const handlers = createRoomHandlers(codenamesRooms, {
  ...limits,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
  canToggleReady: () => false,
  onRoomJoin: sendGameState,
  handleGameDeparture(room, { wasPlayer, kicked, deleted, userId, saveMatch }) {
    matchReviews.get(room)?.delete(userId)
    reopenWaitingRoom(room)
    const game = games.get(room)
    if (!game || game.phase === 'game-over') return
    if (game.pendingResult) {
      if (deleted) {
        cancelTransition(room)
        advanceCodenamesGame(game)
        persistCodenamesResult(game, saveMatch)
      }
      return
    }
    if (!wasPlayer) return
    cancelTransition(room)
    finishCodenamesGame(game, null, kicked ? 'aborted' : 'forfeit')
    openMatchReviews(room, game)
    if (!kicked) persistCodenamesResult(game, saveMatch, userId)
    return { notify: (io) => publishGame(io, room, game) }
  },
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, firstPlayerMode, maxPlayers, allowSpectators, spectatorCanSeeRoles, password, isPublic, isPrivate, confirmRemoveSpectators, wordLanguage, pace } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (firstPlayerMode !== undefined && !CODENAMES_FIRST_TURNS.includes(firstPlayerMode)) return null
    if (wordLanguage !== undefined && !CODENAMES_WORD_LANGUAGES.includes(wordLanguage)) return null
    if (pace !== undefined && !CODENAMES_PACES.includes(pace)) return null
    if (maxPlayers !== undefined && !CODENAMES_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (maxPlayers !== undefined && room && CODENAMES_TEAMS.some((team) =>
      room.players.filter((player) => playerDetails(player).team === team).length > codenamesTeamCapacity(maxPlayers)
    )) return null
    if (allowSpectators !== undefined && typeof allowSpectators !== 'boolean') return null
    if (spectatorCanSeeRoles !== undefined && typeof spectatorCanSeeRoles !== 'boolean') return null
    if (isPrivate !== undefined && typeof isPrivate !== 'boolean') return null
    if (isPublic !== undefined && typeof isPublic !== 'boolean') return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return {
      name, firstPlayerMode, maxPlayers, allowSpectators, spectatorCanSeeRoles, isPrivate: privacy, confirmRemoveSpectators, wordLanguage, pace,
      password: privateRoom ? password : null,
    }
  },
})

export const removeAccountFromCodenames = handlers.removeAccountFromRooms

export function registerCodenamesRooms(io, resolveIdentity, acquireMembership, saveMatch, roomNamespaces) {
  registerRoomSockets(io, {
    roomNamespaces,
    store: codenamesRooms, handlers, resolveIdentity, acquireMembership, saveMatch,
    onRoomResume: sendGameState,
    canSendRoomChat: (room, member) => room.status !== 'in-progress' ||
      (room.players.includes(member) && !activeSpymasterChat(room)?.senders.has(member.userId)),
    voteOptions: {
      getGame: (roomId) => {
        const game = games.get(codenamesRooms.getRoom(roomId))
        return game?.phase === 'game-over' || game?.pendingResult ? { phase: 'finished' } : game
      },
      discardGame(namespace, room) {
        const game = games.get(room)
        if (!game || game.phase === 'game-over' || game.pendingResult) return
        cancelTransition(room)
        finishCodenamesGame(game, null, 'aborted')
        publishTransition(namespace, room, game, saveMatch)
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, CodenamesSpymasterChatEvents.HISTORY, ({ roomId, matchId }) => {
        const room = typeof roomId === 'string' ? restoreRoom(roomId, false) : null
        if (!room) return { ok: false, code: 'NOT_IN_ROOM' }
        const access = spymasterChatAccess(room, socket, matchId)
        if (!access) return { ok: false, code: 'CHAT_UNAVAILABLE' }
        return chatHistory(access.chat, access.sender.userId)
      })
      registerRequest(socket, CodenamesSpymasterChatEvents.SEND, (payload, room) => {
        if (!room || room.id !== payload.roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        const access = spymasterChatAccess(room, socket, payload.matchId)
        if (!access) return { ok: false, code: 'CHAT_UNAVAILABLE' }
        const { chat, sender } = access
        return sendChatMessage(chat, sender, payload, (text) => {
          const entry = appendChatEntry(chat, socket.data, { kind: 'message', text, team: sender.team })
          for (const member of room.players) {
            if (chat.senders.has(member.userId)) {
              io.sockets.get(member.socketId)?.emit(CodenamesSpymasterChatEvents.ENTRY, {
                roomId: room.id, matchId: chat.matchId, entry,
              })
            }
          }
        })
      })
      registerRequest(socket, CODENAMES_WAITING_EVENT, (payload, room) => {
        if (!room || room.id !== payload.roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        if (room.status === 'in-progress') return { ok: false, code: 'GAME_IN_PROGRESS' }
        if (matchReviews.get(room)?.has(socket.data.userId) || (payload.action === 'start' && room.status !== 'waiting')) {
          return { ok: false, code: 'WAITING_FOR_RETURNS' }
        }
        const code = applyWaitingAction(io, socket, room, payload, saveMatch)
        return code ? { ok: false, code } : { ok: true }
      })
      registerRequest(socket, CodenamesGameEvents.REQUEST_STATE, ({ roomId }) => {
        if (typeof roomId !== 'string') return { ok: false, code: 'INVALID_PAYLOAD' }
        const room = restoreRoom(roomId, false)
        if (!room) return { ok: false, code: 'NOT_IN_ROOM' }
        return { ok: true, state: viewForMember(room, socket.data.userId) }
      })
      registerRequest(socket, CodenamesGameEvents.ACTION, ({ roomId, matchId, action }, room) => {
        if (!room || room.id !== roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        if (action?.type === 'return-to-waiting') {
          return returnToWaiting(io, socket, room, matchId)
        }
        const game = games.get(room)
        if (!game || game.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
        if (!room.players.some((member) => member.socketId === socket.id)) return { ok: false, code: 'NOT_A_PLAYER' }
        if (expireClock(io, room, game, saveMatch)) return { ok: false, code: 'TIME_EXPIRED' }
        const code = applyCodenamesAction(game, socket.data.userId, action)
        if (code) return { ok: false, code }
        if (action.type !== 'clue-draft') publishTransition(io, room, game, saveMatch)
        return { ok: true, revision: game.revision }
      })
    },
  })
}

function applyWaitingAction(io, socket, room, payload, saveMatch) {
  if (payload.action === 'start') {
    if (room.hostSocketId !== socket.id) return 'NOT_HOST'
    const { players } = codenamesRooms.toRoomDetail(room)
    const testEnabled = duetTestEnabled()
    const issue = codenamesStartIssue(players, room.maxPlayers, room.hostUserId, testEnabled)
    if (issue) return issue
    const game = createCodenamesGame({
      roomId: room.id, players, firstPlayerMode: room.firstPlayerMode, wordLanguage: room.wordLanguage, pace: room.pace,
      automatedTeam: codenamesAutomatedTeam(players, testEnabled),
    })
    if (process.env.NODE_ENV !== 'production' && process.env.CODENAMES_DEBUG_STATE === '1') {
      console.debug(JSON.stringify({ event: 'codenames.match.initialState', state: game }, null, 2))
    }
    games.set(room, game)
    spymasterChats.set(game, {
      matchId: game.matchId,
      chatEntries: [],
      nextChatEntryId: 1,
      chatRateLimits: new Map(),
      senders: new Map(game.players.filter(({ role }) => role === 'spymaster')
        .map(({ userId, team }) => [userId, { userId, team }])),
    })
    closeRoomVote(io, room)
    room.status = 'in-progress'
    publishRoom(io, room)
    publishTransition(io, room, game, saveMatch)
    io.to(room.id).emit(CODENAMES_STARTED_EVENT, { roomId: room.id })
    return
  }

  const player = room.players.find((member) => member.socketId === socket.id)
  if (!player) return 'NOT_A_PLAYER'
  const current = playerDetails(player)

  switch (payload.action) {
    case 'team': {
      let { team } = payload
      const capacity = codenamesTeamCapacity(room.maxPlayers)
      const hasSpace = (team) => room.players.filter((member) => playerDetails(member).team === team).length < capacity
      if (team === 'random') {
        if (current.team !== null) return 'INVALID_PAYLOAD'
        const available = CODENAMES_TEAMS.filter(hasSpace)
        if (!available.length) return 'TEAM_FULL'
        team = available[Math.floor(Math.random() * available.length)]
      } else {
        if (team !== null && !CODENAMES_TEAMS.includes(team)) return 'INVALID_PAYLOAD'
        if (team === current.team) return
        if (team && !hasSpace(team)) return 'TEAM_FULL'
      }
      teamPreferences.set(player, { team, wantsSpymaster: false })
      if (player.isReady) {
        player.isReady = false
        publishChatEntry(io, room, player, { kind: 'ready', isReady: false })
      }
      break
    }
    case 'volunteer':
      if (!current.team || typeof payload.wantsSpymaster !== 'boolean') return 'INVALID_PAYLOAD'
      teamPreferences.set(player, { ...current, wantsSpymaster: payload.wantsSpymaster })
      break
    case 'ready':
      if (player.userId === room.hostUserId) return
      if (!current.team || typeof payload.isReady !== 'boolean') return 'INVALID_PAYLOAD'
      if (player.isReady === payload.isReady) return
      player.isReady = payload.isReady
      publishChatEntry(io, room, player, { kind: 'ready', isReady: player.isReady })
      break
    default:
      return 'INVALID_PAYLOAD'
  }

  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: codenamesRooms.toRoomDetail(room) })
}

function registerRequest(socket, event, handler) {
  socket.on(event, (payload, acknowledge) => {
    const reply = acknowledge ?? payload
    if (typeof reply !== 'function') return
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return reply({ ok: false, code: 'INVALID_PAYLOAD' })
    }
    reply(handler(payload, codenamesRooms.getRoomBySocketId(socket.id)))
  })
}

function activeSpymasterChat(room) {
  if (room.status === 'in-progress') return spymasterChats.get(games.get(room))
}

function spymasterChatAccess(room, socket, matchId) {
  const chat = activeSpymasterChat(room)
  if (!chat || chat.matchId !== matchId) return
  const player = room.players.find(({ socketId }) => socketId === socket.id)
  const sender = player && chat.senders.get(player.userId)
  if (sender) return { chat, sender }
}

function openMatchReviews(room, game) {
  spymasterChats.delete(game)
  const reviews = matchReviews.get(room) ?? new Map()
  for (const member of roomMembers(room)) {
    if (!reviews.has(member.userId)) reviews.set(member.userId, game)
  }
  matchReviews.set(room, reviews)
  room.status = 'finished'
  reopenWaitingRoom(room)
}

function reopenWaitingRoom(room) {
  if (room.status !== 'finished' || room.players.some(({ userId }) => matchReviews.get(room)?.has(userId))) return
  games.delete(room)
  room.status = 'waiting'
}

function returnToWaiting(io, socket, room, matchId) {
  const { userId } = socket.data
  const reviews = matchReviews.get(room)
  const review = reviews?.get(userId)
  if (!review) return { ok: false, code: 'STALE_MATCH' }
  if (review.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
  reviews.delete(userId)
  const player = room.players.find((member) => member.userId === userId)
  if (player) {
    teamPreferences.set(player, { ...playerDetails(player), wantsSpymaster: false })
    player.isReady = false
  }
  reopenWaitingRoom(room)
  publishRoom(io, room)
  sendGameState(socket, room)
  return { ok: true }
}

function viewForMember(room, userId) {
  const review = matchReviews.get(room)?.get(userId)
  const game = review ?? (room.status === 'in-progress' ? games.get(room) : undefined)
  const revealKey = room.allowSpectators && room.spectatorCanSeeRoles !== false &&
    room.spectators.some((spectator) => spectator.userId === userId)
  return codenamesGameView(game, userId, { revealKey })
}

function sendGameState(socket, room) {
  socket.emit(CodenamesGameEvents.STATE, { roomId: room.id, state: viewForMember(room, socket.data.userId) })
}

function publishRoom(io, room) {
  io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: codenamesRooms.toRoomDetail(room) })
  io.to('lobby').emit(LobbyEvents.ROOM_UPDATED, codenamesRooms.toRoomInfo(room))
}

function publishGame(io, room, game) {
  if (game) game.revision++
  for (const member of roomMembers(room)) {
    const socket = io.sockets.get(member.socketId)
    if (socket) sendGameState(socket, room)
  }
}

function cancelTransition(room) {
  clearTimeout(transitions.get(room))
  transitions.delete(room)
}

function syncClock(game) {
  const durationMs = game.pace === 'timed' && CODENAMES_TIME_SECONDS[game.phase] * 1000
  if (!durationMs) {
    delete game.timer
    return
  }
  const key = game.roundId ?? `${game.phase}:${game.turnNumber}`
  if (game.timer?.key !== key) game.timer = { key, durationMs, endsAt: Date.now() + durationMs }
}

function scheduleTransition(room, game, delay, advance) {
  const timer = setTimeout(() => {
    if (transitions.get(room) !== timer || codenamesRooms.getRoom(room.id) !== room || games.get(room) !== game) return
    advance()
  }, delay)
  transitions.set(room, timer)
  timer.unref()
}

function expireClock(io, room, game, saveMatch) {
  const clock = game.timer
  if (!clock) return false
  if (clock.expired) return true
  if (Date.now() < clock.endsAt) return false
  clock.expired = true
  cancelTransition(room)
  scheduleTransition(room, game, GAME_TIMER_EXPIRY_DELAY_MS, () => {
    resolveCodenamesTimeout(game)
    publishTransition(io, room, game, saveMatch)
  })
  const owners = new Set(codenamesClockOwners(game))
  for (const member of room.players) {
    if (owners.has(member.userId) && member.isConnected) {
      io.sockets.get(member.socketId)?.emit(GAME_TIMER_EXPIRED, { roomId: room.id })
    }
  }
  return true
}

function publishTransition(io, room, game, saveMatch) {
  cancelTransition(room)
  syncClock(game)
  if (game.phase === 'game-over') {
    openMatchReviews(room, game)
    persistCodenamesResult(game, saveMatch)
    closeRoomVote(io, room)
    publishRoom(io, room)
  }
  if (game.pendingResult) closeRoomVote(io, room)
  publishGame(io, room, game)
  if (game.timer) {
    const scheduleClock = () => scheduleTransition(room, game, Math.max(0, game.timer.endsAt - Date.now()), () => {
      if (!expireClock(io, room, game, saveMatch)) scheduleClock()
    })
    scheduleClock()
    return
  }
  const delay = game.pendingResult
    ? terminalRevealDelaysMs[game.pendingResult.winner === game.currentTeam ? 'success' : 'failure']
    : transitionDelaysMs[game.phase]
  if (delay === undefined) return

  scheduleTransition(room, game, delay, () => {
    if (advanceCodenamesGame(game)) publishTransition(io, room, game, saveMatch)
  })
}
