import {
  CODENAMES_FIRST_TURNS, CODENAMES_PLAYER_COUNTS, CODENAMES_STARTED_EVENT, CODENAMES_TEAMS,
  CODENAMES_WAITING_EVENT, codenamesAutomatedTeam, codenamesStartIssue, codenamesTeamCapacity,
} from '../../../shared/codenames-room.mjs'
import { CodenamesGameEvents } from '../../../shared/codenames-game.mjs'
import { publishChatEntry } from '../../realtime/rooms/chat.js'
import { LobbyEvents, RoomEvents } from '../../realtime/rooms/events.js'
import { createRoomHandlers } from '../../realtime/rooms/handlers.js'
import { registerRoomSockets } from '../../realtime/rooms/sockets.js'
import { createRoomStore, roomMembers } from '../../realtime/rooms/store.js'
import { closeRoomVote } from '../../realtime/rooms/votes.js'
import { advanceCodenamesGame, applyCodenamesAction, codenamesGameView, createCodenamesGame, finishCodenamesGame } from './game.js'
import { persistCodenamesResult } from './results.js'

const minPlayers = CODENAMES_PLAYER_COUNTS[0]
const maxPlayers = CODENAMES_PLAYER_COUNTS.at(-1)
const limits = { minPlayers, maxPlayers }
// The shared role switch creates a new member object. Returning from spectating
// therefore starts with a clean team and spymaster preference.
const teamPreferences = new WeakMap()
const playerDetails = (player) => teamPreferences.get(player) ?? { team: null, wantsSpymaster: false }
const games = new WeakMap()
const transitions = new WeakMap()
const duetTestEnabled = () => process.env.NODE_ENV !== 'production' && process.env.CODENAMES_TEST_DUET === '1'
const revealDelayMs = 650

export const codenamesRooms = createRoomStore({
  ...limits,
  firstPlayerModes: CODENAMES_FIRST_TURNS,
  defaultFirstPlayerMode: 'randomized',
  defaultMaxPlayers: maxPlayers,
  hostReadyByDefault: false,
  playerDetails,
  detailSettings: () => ({ duetTestEnabled: duetTestEnabled() }),
})

const handlers = createRoomHandlers(codenamesRooms, {
  ...limits,
  acknowledgeUpdates: true,
  acknowledgeRoles: true,
  canToggleReady: () => false,
  onRoomJoin: sendGameState,
  handleGameDeparture(room, { wasPlayer, kicked, userId, saveMatch }) {
    const game = games.get(room)
    if (!wasPlayer || !game || game.phase === 'game-over') return
    cancelTransition(room)
    finishCodenamesGame(game, null, kicked ? 'aborted' : 'forfeit')
    room.status = 'finished'
    if (!kicked) persistCodenamesResult(game, saveMatch, userId)
    return { notify: (io) => publishGame(io, room, game) }
  },
  parseSettings(payload, room) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const { name, firstPlayerMode, maxPlayers, allowSpectators, password, isPublic, isPrivate, confirmRemoveSpectators } = payload
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return null
    if (firstPlayerMode !== undefined && !CODENAMES_FIRST_TURNS.includes(firstPlayerMode)) return null
    if (maxPlayers !== undefined && !CODENAMES_PLAYER_COUNTS.includes(maxPlayers)) return null
    if (maxPlayers !== undefined && room && CODENAMES_TEAMS.some((team) =>
      room.players.filter((player) => playerDetails(player).team === team).length > codenamesTeamCapacity(maxPlayers)
    )) return null
    if (allowSpectators !== undefined && typeof allowSpectators !== 'boolean') return null
    if (isPrivate !== undefined && typeof isPrivate !== 'boolean') return null
    if (isPublic !== undefined && typeof isPublic !== 'boolean') return null
    if (isPublic !== undefined && isPublic === isPrivate) return null
    if (password !== undefined && typeof password !== 'string') return null

    const privacy = isPublic === undefined ? isPrivate : !isPublic
    const privateRoom = privacy ?? room?.isPrivate ?? false
    if (privateRoom && !(password ?? room?.password)?.trim()) return null
    return {
      name, firstPlayerMode, maxPlayers, allowSpectators, isPrivate: privacy, confirmRemoveSpectators,
      password: privateRoom ? password : null,
    }
  },
})

export const removeAccountFromCodenames = handlers.removeAccountFromRooms

export function registerCodenamesRooms(io, resolveIdentity, acquireMembership, saveMatch) {
  registerRoomSockets(io, {
    store: codenamesRooms, handlers, resolveIdentity, acquireMembership, saveMatch,
    onRoomResume: sendGameState,
    voteOptions: {
      getGame: (roomId) => {
        const game = games.get(codenamesRooms.getRoom(roomId))
        return game?.phase === 'game-over' ? { phase: 'finished' } : game
      },
      discardGame(namespace, room) {
        const game = games.get(room)
        if (!game || game.phase === 'game-over') return
        cancelTransition(room)
        finishCodenamesGame(game, null, 'aborted')
        room.status = 'finished'
        publishRoom(namespace, room)
        publishGame(namespace, room, game)
      },
    },
    onConnection(socket, restoreRoom) {
      registerRequest(socket, CODENAMES_WAITING_EVENT, (payload, room) => {
        if (!room || room.id !== payload?.roomId || room.status !== 'waiting') {
          return { ok: false, code: 'NOT_IN_ROOM' }
        }
        const code = applyWaitingAction(io, socket, room, payload, saveMatch)
        return code ? { ok: false, code } : { ok: true }
      })
      registerRequest(socket, CodenamesGameEvents.REQUEST_STATE, ({ roomId }) => {
        if (typeof roomId !== 'string') return { ok: false, code: 'INVALID_PAYLOAD' }
        const room = restoreRoom(roomId, false)
        if (!room) return { ok: false, code: 'NOT_IN_ROOM' }
        return { ok: true, state: codenamesGameView(games.get(room), socket.data.userId) }
      })
      registerRequest(socket, CodenamesGameEvents.ACTION, ({ roomId, matchId, action }, room) => {
        if (!room || room.id !== roomId) return { ok: false, code: 'NOT_IN_ROOM' }
        const game = games.get(room)
        if (!game || game.matchId !== matchId) return { ok: false, code: 'STALE_MATCH' }
        if (action?.type === 'return-to-waiting') {
          if (room.hostSocketId !== socket.id) return { ok: false, code: 'NOT_HOST' }
          if (game.phase !== 'game-over') return { ok: false, code: 'GAME_IN_PROGRESS' }
          cancelTransition(room)
          games.delete(room)
          room.status = 'waiting'
          for (const player of room.players) player.isReady = false
          publishRoom(io, room)
          publishGame(io, room, null)
          return { ok: true }
        }
        if (!room.players.some((member) => member.socketId === socket.id)) return { ok: false, code: 'NOT_A_PLAYER' }
        const code = applyCodenamesAction(game, socket.data.userId, action)
        if (code) return { ok: false, code }
        publishTransition(io, room, game, saveMatch)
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
      roomId: room.id, players, firstPlayerMode: room.firstPlayerMode,
      automatedTeam: codenamesAutomatedTeam(players, testEnabled),
    })
    if (process.env.NODE_ENV !== 'production' && process.env.CODENAMES_DEBUG_STATE === '1') {
      console.debug(JSON.stringify({ event: 'codenames.match.initialState', state: game }, null, 2))
    }
    games.set(room, game)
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
      const { team } = payload
      if (team !== null && !CODENAMES_TEAMS.includes(team)) return 'INVALID_PAYLOAD'
      if (team === current.team) return
      if (team && room.players.filter((member) => playerDetails(member).team === team).length >= codenamesTeamCapacity(room.maxPlayers)) {
        return 'TEAM_FULL'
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

function sendGameState(socket, room) {
  socket.emit(CodenamesGameEvents.STATE, { roomId: room.id, state: codenamesGameView(games.get(room), socket.data.userId) })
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

function publishTransition(io, room, game, saveMatch) {
  cancelTransition(room)
  if (game.phase === 'game-over') {
    room.status = 'finished'
    persistCodenamesResult(game, saveMatch)
    closeRoomVote(io, room)
    publishRoom(io, room)
  }
  publishGame(io, room, game)
  if (game.phase !== 'automated-turn' && game.phase !== 'revealing') return

  const timer = setTimeout(() => {
    if (transitions.get(room) !== timer || codenamesRooms.getRoom(room.id) !== room || games.get(room) !== game) return
    if (advanceCodenamesGame(game)) publishTransition(io, room, game, saveMatch)
  }, revealDelayMs)
  transitions.set(room, timer)
  timer.unref()
}
