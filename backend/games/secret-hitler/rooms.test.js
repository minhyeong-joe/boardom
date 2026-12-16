import assert from 'node:assert/strict'
import test from 'node:test'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { SECRET_HITLER_ROUND_FEEDBACK_MS, SecretHitlerGameEvents } from '../../../shared/secret-hitler-game.mjs'
import { SECRET_HITLER_GAME_ID } from '../../../shared/secret-hitler-room.mjs'
import { RoomEvents } from '../../realtime/rooms/events.js'
import { registerSecretHitlerRooms } from './rooms.js'

function roomSockets(saveMatch) {
  let onConnect
  const io = {
    sockets: new Map(),
    use() {},
    on(_event, listener) { onConnect = listener },
    to(room) {
      return { emit(event, data) {
        for (const socket of io.sockets.values()) {
          if (socket.rooms.has(room)) socket.emit(event, data)
        }
      } }
    },
  }
  registerSecretHitlerRooms(io, undefined, undefined, undefined, saveMatch)
  return ['host', 'one', 'two', 'three', 'four'].map((id) => {
    const handlers = new Map()
    const events = new Map()
    const socket = {
      id, data: { userId: id, username: id }, rooms: new Set(),
      on: (event, handler) => handlers.set(event, handler),
      onAny() {},
      join(room) { this.rooms.add(room) },
      leave(room) { this.rooms.delete(room) },
      to: (room) => io.to(room),
      emit: (event, data) => events.set(event, data),
      last: (event) => events.get(event),
      request(event, data) {
        let result
        handlers.get(event)(data, (reply) => { result = reply })
        return result
      },
    }
    io.sockets.set(id, socket)
    onConnect(socket)
    return socket
  })
}

test('timed Secret Hitler locks late inputs and starts a fresh clock after each feedback phase', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100_000 })
  const [host, one, two, three, four] = roomSockets()
  const { roomDetail } = host.request(RoomEvents.CREATE, {
    name: 'Timed elections', maxPlayers: 5, firstPlayerMode: 'rotating', pace: 'timed',
  })
  const roomId = roomDetail.id
  t.after(() => {
    for (const socket of [one, two, three, four, host]) socket.request(RoomEvents.LEAVE, { roomId })
  })
  assert.equal(roomDetail.pace, 'timed')
  for (const socket of [one, two, three, four]) {
    assert.equal(socket.request(RoomEvents.JOIN, { roomId }).ok, true)
    socket.request(RoomEvents.READY)
  }
  assert.equal(host.request(SecretHitlerGameEvents.START, { roomId }).ok, true)

  const read = (socket) => socket.request(SecretHitlerGameEvents.REQUEST_STATE, { roomId }).state
  const act = (socket, { matchId, decisionId }, action) =>
    socket.request(SecretHitlerGameEvents.ACTION, { roomId, matchId, decisionId, action })
  const nomination = read(host)
  assert.equal(nomination.presidentId, 'host')
  assert.equal(nomination.timer.durationMs, 90_000)
  t.mock.timers.tick(90_000)
  assert.deepEqual(host.last(GAME_TIMER_EXPIRED), { roomId })
  assert.equal(one.last(GAME_TIMER_EXPIRED), undefined)
  assert.equal(act(host, nomination, { type: 'nominate', targetUserId: 'four' }).code, 'TIME_EXPIRED')
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)

  const election = read(two)
  assert.equal(election.phase, 'election')
  assert.equal(election.chancellorId, 'one')
  assert.equal(election.timer.remainingMs, 30_000)
  t.mock.timers.tick(20_000)
  assert.equal(act(two, election, { type: 'vote', vote: 'nein' }).ok, true)
  assert.equal(read(two).timer.remainingMs, 10_000)
  t.mock.timers.tick(10_000)
  assert.equal(two.last(GAME_TIMER_EXPIRED), undefined)
  assert.deepEqual(three.last(GAME_TIMER_EXPIRED), { roomId })
  assert.equal(act(three, election, { type: 'vote', vote: 'nein' }).code, 'TIME_EXPIRED')
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)

  const feedback = read(host)
  assert.equal(feedback.phase, 'round-feedback')
  assert.equal(feedback.timer, undefined)
  assert.equal(feedback.history.at(-1).ballots.find(({ userId }) => userId === 'two').vote, 'nein')
  t.mock.timers.tick(SECRET_HITLER_ROUND_FEEDBACK_MS.election)
  assert.equal(read(host).timer.remainingMs, 15_000)
  const remaining = read(host).private.decision.policies.slice(1).map(({ party }) => party)
  t.mock.timers.tick(15_000)
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)
  t.mock.timers.tick(SECRET_HITLER_ROUND_FEEDBACK_MS['policy-handoff'])
  const enactment = read(one)
  assert.equal(enactment.phase, 'chancellor-discard')
  assert.equal(enactment.timer.remainingMs, 15_000)
  assert.deepEqual(enactment.private.decision.policies.map(({ party }) => party), remaining)
})

test('a completed Secret Hitler match saves each original seat with its team outcome', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100_000 })
  const saved = []
  const sockets = roomSockets((match) => saved.push(match))
  const [host, ...guests] = sockets
  const { roomDetail: { id: roomId } } = host.request(RoomEvents.CREATE, {
    name: 'History test', maxPlayers: 5, firstPlayerMode: 'rotating',
  })
  t.after(() => {
    for (const socket of [...guests, host]) socket.request(RoomEvents.LEAVE, { roomId })
  })
  for (const socket of guests) {
    assert.equal(socket.request(RoomEvents.JOIN, { roomId }).ok, true)
    socket.request(RoomEvents.READY)
  }
  const { ok, matchId } = host.request(SecretHitlerGameEvents.START, { roomId })
  assert.equal(ok, true)
  const read = () => host.request(SecretHitlerGameEvents.REQUEST_STATE, { roomId }).state
  const act = (socket, decisionId, action) => {
    assert.equal(socket.request(SecretHitlerGameEvents.ACTION, { roomId, matchId, decisionId, action }).ok, true)
  }

  // Unanimous rejections enact policies through chaos without revealing hands or triggering powers.
  for (let round = 0; round < 30 && !read().result; round++) {
    const nomination = read()
    const president = sockets.find(({ id }) => id === nomination.presidentId)
    const nominee = sockets.find(({ id }) => id !== nomination.presidentId)
    act(president, nomination.decisionId, { type: 'nominate', targetUserId: nominee.id })
    const { decisionId } = read()
    for (const socket of sockets) act(socket, decisionId, { type: 'vote', vote: 'nein' })
    t.mock.timers.tick(SECRET_HITLER_ROUND_FEEDBACK_MS.election)
    t.mock.timers.tick(SECRET_HITLER_ROUND_FEEDBACK_MS.policy)
  }

  const { result, revealedRoles } = read()
  assert.equal(result.reason, 'policy-track')
  await Promise.resolve()
  assert.equal(saved.length, 1)
  const [match] = saved
  assert.equal(match._id, matchId)
  assert.equal(match.gameId, SECRET_HITLER_GAME_ID)
  assert.equal(match.resultVersion, 1)
  assert.deepEqual(match.players.map(({ userId, rank, details }) => ({ userId, rank, details })),
    revealedRoles.map(({ userId, role }) => ({
      userId, rank: (role === 'hitler' ? 'fascist' : role) === result.winner ? 1 : 2, details: { role },
    })))

  const { decisionId } = read()
  for (const socket of sockets) act(socket, decisionId, { type: 'return-to-waiting' })
  await Promise.resolve()
  assert.equal(saved.length, 1)
})
