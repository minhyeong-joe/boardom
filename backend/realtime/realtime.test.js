import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import express from 'express'
import { io as connectSocket } from 'socket.io-client'
import { GameEvents, LobbyEvents, RoomEvents } from '../games/vale-of-eternity/socket/contracts.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { attachGameSockets } from './index.js'

async function startServer(t, options) {
  const app = express()
  app.get('/', (_request, response) => response.send('Boardom'))
  const httpServer = createServer(app)
  const io = attachGameSockets(httpServer, options)
  const clients = []
  t.after(async () => {
    for (const client of clients) client.disconnect()
    await io.close()
  })
  httpServer.listen(0, '127.0.0.1')
  await once(httpServer, 'listening')

  const origin = `http://127.0.0.1:${httpServer.address().port}`
  return {
    origin,
    newClient(namespace, options) {
      const socket = connectSocket(`${origin}${namespace}`, {
        autoConnect: false, reconnection: false, timeout: 1_500, ...options,
      })
      clients.push(socket)
      return socket
    },
  }
}

function receive(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve))
}

async function connect(socket) {
  const connected = new Promise((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
  socket.connect()
  await connected
  return socket
}

function request(socket, event, payload) {
  return socket.timeout(1_500).emitWithAck(event, payload)
}

test('Vale shares the Express server and rejects connections without a platform identity resolver', { timeout: 5_000 }, async (t) => {
  const { origin, newClient } = await startServer(t, { uiOrigin: 'https://boardom.example' })
  const response = await fetch(origin)
  assert.equal(await response.text(), 'Boardom')

  const deniedOrigin = await fetch(`${origin}/socket.io/?EIO=4&transport=polling`, {
    headers: { Origin: 'https://another.example' },
  })
  assert.equal(deniedOrigin.status, 403)
  await deniedOrigin.text()

  await assert.rejects(connect(newClient(`/${VALE_GAME_ID}`, {
    auth: { userId: 'forged', displayName: 'Forged', avatarId: 'avatar_7' },
  })), { message: 'UNAUTHORIZED' })
})

test('Vale uses resolved member identity in isolated lobby, room, and match traffic', { timeout: 5_000 }, async (t) => {
  const members = new Map([
    ['host-ticket', { userId: 'host', displayName: 'Host', avatarId: 'avatar_4' }],
    ['guest-ticket', { userId: 'guest', displayName: 'Guest' }],
    ['viewer-ticket', { userId: 'viewer', displayName: 'Viewer', avatarId: 'avatar_7' }],
  ])
  const { newClient } = await startServer(t, {
    resolveIdentity: (socket) => members.get(socket.handshake.auth.ticket),
  })
  const namespace = `/${VALE_GAME_ID}`
  const root = await connect(newClient('/'))
  const rootEvents = []
  root.onAny((event) => rootEvents.push(event))

  const host = await connect(newClient(namespace, {
    transports: ['websocket'],
    auth: { ticket: 'host-ticket', userId: 'forged', avatarId: 'avatar_7' },
  }))
  const guest = await connect(newClient(namespace, { transports: ['polling'], auth: { ticket: 'guest-ticket' } }))
  const viewer = await connect(newClient(namespace, { auth: { ticket: 'viewer-ticket' } }))
  const roomAdded = receive(guest, LobbyEvents.ROOM_ADDED)
  const created = await request(host, RoomEvents.CREATE, { name: 'Vale room', maxPlayers: 2, allowSpectators: true })
  assert.equal(created.ok, true)
  const { id: roomId, players } = created.roomDetail
  assert.deepEqual(players[0], {
    userId: 'host', displayName: 'Host', username: 'Host', avatarId: 'avatar_4', isConnected: true, isReady: true,
  })
  assert.equal((await roomAdded).id, roomId)

  const joined = await request(guest, RoomEvents.JOIN, { roomId })
  assert.equal(joined.roomDetail.players[1].avatarId, 'avatar_1')
  const spectating = await request(viewer, RoomEvents.JOIN, { roomId })
  assert.deepEqual(spectating.roomDetail.spectators, [
    { userId: 'viewer', displayName: 'Viewer', username: 'Viewer', avatarId: 'avatar_7' },
  ])

  const roomUpdated = receive(host, RoomEvents.UPDATED)
  guest.emit(RoomEvents.READY)
  assert.equal((await roomUpdated).roomDetail.players[1].isReady, true)
  const guestState = receive(guest, GameEvents.STATE)
  host.emit(GameEvents.START)
  const started = await guestState
  assert.equal(started.phase, 'hunting')
  assert.deepEqual(started.players.map(({ avatarId }) => avatarId), ['avatar_4', 'avatar_1'])

  const newHost = await connect(newClient(namespace, { auth: { ticket: 'host-ticket' } }))
  const replaced = receive(host, RoomEvents.REPLACED)
  const resumed = await request(newHost, RoomEvents.RESUME, { roomId })
  assert.equal(resumed.roomDetail.players[0].avatarId, 'avatar_4')
  assert.deepEqual(await replaced, { roomId })
  const resumedState = receive(newHost, GameEvents.STATE)
  newHost.emit(GameEvents.REQUEST_STATE, { roomId })
  assert.equal((await resumedState).players[0].displayName, 'Host')
  assert.deepEqual(rootEvents, [])

  for (const member of [viewer, guest, newHost]) {
    assert.equal((await request(member, RoomEvents.LEAVE, { roomId })).ok, true)
  }
})
