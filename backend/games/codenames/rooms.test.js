import assert from 'node:assert/strict'
import test from 'node:test'
import { CodenamesGameEvents } from '../../../shared/codenames-game.mjs'
import { CODENAMES_TIME_SECONDS, CODENAMES_WAITING_EVENT } from '../../../shared/codenames-room.mjs'
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from '../../../shared/game-timer.mjs'
import { RoomEvents } from '../../realtime/rooms/events.js'
import { registerCodenamesRooms } from './rooms.js'

function roomSockets() {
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
  registerCodenamesRooms(io)
  return ['host', 'red', 'blue-master', 'blue'].map((id) => {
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

test('timed Codenames locks expired inputs, gives the cue first and advances each phase', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100_000 })
  const [host, red, blueMaster, blue] = roomSockets()
  const { roomDetail } = host.request(RoomEvents.CREATE, {
    name: 'Timed clues', maxPlayers: 4, firstPlayerMode: 'red-first', pace: 'timed',
  })
  const roomId = roomDetail.id
  t.after(() => {
    for (const socket of [red, blueMaster, blue, host]) socket.request(RoomEvents.LEAVE, { roomId })
  })
  const waiting = (socket, action, fields) => socket.request(CODENAMES_WAITING_EVENT, { roomId, action, ...fields })
  const read = (socket) => socket.request(CodenamesGameEvents.REQUEST_STATE, { roomId }).state
  for (const socket of [red, blueMaster, blue]) assert.equal(socket.request(RoomEvents.JOIN, { roomId }).ok, true)
  for (const socket of [host, red]) assert.equal(waiting(socket, 'team', { team: 'red' }).ok, true)
  for (const socket of [blueMaster, blue]) assert.equal(waiting(socket, 'team', { team: 'blue' }).ok, true)
  for (const socket of [host, blueMaster]) assert.equal(waiting(socket, 'volunteer', { wantsSpymaster: true }).ok, true)
  for (const socket of [red, blueMaster, blue]) assert.equal(waiting(socket, 'ready', { isReady: true }).ok, true)
  assert.equal(waiting(host, 'start').ok, true)

  const initial = read(host)
  const act = (socket, action) => socket.request(CodenamesGameEvents.ACTION, { roomId, matchId: initial.matchId, action })
  assert.equal(initial.phase, 'preparation')
  const preparationMs = CODENAMES_TIME_SECONDS.preparation * 1000
  const clueMs = CODENAMES_TIME_SECONDS['clue-giving'] * 1000
  const votingMs = CODENAMES_TIME_SECONDS.voting * 1000
  assert.equal(initial.timer.durationMs, preparationMs)
  assert.ok(read(blueMaster).tiles.every(({ identity }) => identity))
  assert.ok(read(red).tiles.every(({ identity }) => !identity))

  const draft = { type: 'clue-draft', turnNumber: 1, word: 'Forest', number: 2 }
  t.mock.timers.tick(preparationMs)
  assert.equal(act(host, draft).code, 'TIME_EXPIRED')
  assert.deepEqual(host.last(GAME_TIMER_EXPIRED), { roomId })
  assert.deepEqual(blueMaster.last(GAME_TIMER_EXPIRED), { roomId })
  assert.equal(red.last(GAME_TIMER_EXPIRED), undefined)
  assert.equal(read(host).phase, 'preparation')
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)
  assert.equal(read(host).timer.remainingMs, clueMs)
  assert.equal(act(host, draft).ok, true)
  assert.equal(read(host).clueDraft.word, 'Forest')
  assert.equal(read(red).clueDraft, undefined)
  assert.equal(act(host, { ...draft, word: 'invalid word' }).ok, true)

  t.mock.timers.tick(clueMs)
  assert.equal(act(host, draft).code, 'TIME_EXPIRED')
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)
  const vote = read(red)
  assert.equal(vote.clue.word, '')
  assert.equal(vote.clue.number, 2)
  assert.equal(vote.guessesRemaining, 3)
  assert.equal(vote.timer.remainingMs, votingMs)

  t.mock.timers.tick(votingMs)
  assert.equal(act(red, { type: 'confirm', roundId: vote.roundId }).code, 'TIME_EXPIRED')
  assert.deepEqual(red.last(GAME_TIMER_EXPIRED), { roomId })
  assert.equal(blue.last(GAME_TIMER_EXPIRED), undefined)
  t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS)
  assert.equal(read(red).pendingTileId, vote.tiles[0].id)
})
