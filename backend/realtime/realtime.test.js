import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import express from 'express'
import mongoose from 'mongoose'
import { io as connectSocket } from 'socket.io-client'
import { hashPassword } from '../auth/passwords.js'
import { tokenHash } from '../auth/sessions.js'
import { ChatEvents, GameEvents, LobbyEvents, RoomEvents } from '../games/vale-of-eternity/socket/contracts.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { RECONNECT_GRACE_MS } from '../games/vale-of-eternity/socket/store/sessions.js'
import AuthSession from '../models/AuthSession.js'
import User from '../models/User.js'
import { authRouter } from '../routes/authRoutes.js'
import { attachGameSockets, removeGameAccount } from './index.js'
import { acquireRoomMembership, outsideRoomFilter } from './room-membership.js'
import { createSocketAccess } from './socket-access.js'

async function startServer(t, { socketAccess, acquireMembership = null, ...options }) {
  const app = express()
  app.get('/', (_request, response) => response.send('Boardom'))
  app.locals.authOrigin = options.uiOrigin
  app.locals.socketAccess = socketAccess
  app.use('/api/auth', authRouter)
  const httpServer = createServer(app)
  const io = attachGameSockets(httpServer, {
    resolveIdentity: socketAccess?.resolveIdentity,
    acquireMembership,
    ...options,
  })
  app.locals.removeGameAccount = (userId) => removeGameAccount(io, userId)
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

function testAccounts(t) {
  const sessions = new Map()
  const users = new Map()
  t.mock.method(AuthSession, 'findOne', ({ _id, expiresAt }) => ({
    session: async () => {
      const session = sessions.get(_id)
      return session?.expiresAt > expiresAt.$gt ? session : null
    },
  }))
  t.mock.method(AuthSession, 'findOneAndDelete', async ({ _id }) => {
    const session = sessions.get(_id)
    sessions.delete(_id)
    return session
  })
  t.mock.method(AuthSession, 'deleteMany', async ({ userId, _id }) => {
    for (const [id, session] of sessions) {
      if (session.userId === userId && id !== _id?.$ne) sessions.delete(id)
    }
  })
  t.mock.method(User, 'deleteOne', async ({ _id }) => { users.delete(_id) })
  t.mock.method(User, 'updateOne', async ({ _id, provider, passwordHash }, { $set }) => {
    const user = users.get(_id)
    if (user?.provider !== provider || user.passwordHash !== passwordHash) return { matchedCount: 0 }
    Object.assign(user, $set)
    return { matchedCount: 1 }
  })
  t.mock.method(User, 'findById', (userId) => ({
    select: async () => users.get(userId),
  }))
  t.mock.method(mongoose.connection, 'transaction', async (operation) => operation({}))

  return function createAccountSession(user, expiresAt = new Date(Date.now() + 60_000)) {
    users.set(user.id, user)
    const token = randomBytes(32).toString('base64url')
    const id = tokenHash(token)
    sessions.set(id, { id, userId: user.id, expiresAt })
    return { id, cookie: `boardom_session=${token}` }
  }
}

function postAuth(origin, endpoint, cookie, options = {}) {
  return fetch(`${origin}/api/auth/${endpoint}`, {
    ...options,
    method: 'POST',
    headers: { ...(cookie && { Cookie: cookie }), ...options.headers },
  })
}

async function getTicket(origin, account) {
  const response = await postAuth(origin, 'socket-ticket', account.cookie)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  return (await response.json()).ticket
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
  assert.equal(created.roomDetail.reconnectGraceMs, RECONNECT_GRACE_MS)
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

  const reconnecting = receive(guest, RoomEvents.PLAYER_RECONNECTING)
  newHost.disconnect()
  assert.equal((await reconnecting).userId, 'host')
  members.set('host-ticket', { userId: 'host', displayName: 'Updated Host', avatarId: 'avatar_5' })
  await connect(newHost)
  const updatedState = receive(newHost, GameEvents.STATE)
  const guestRoomUpdate = receive(guest, RoomEvents.UPDATED)
  newHost.emit(GameEvents.REQUEST_STATE, { roomId })
  const game = await updatedState
  assert.equal(game.phase, 'hunting')
  assert.equal(game.players[0].displayName, 'Host')
  assert.equal(game.players[0].avatarId, 'avatar_5')
  const { players: updatedPlayers } = (await guestRoomUpdate).roomDetail
  assert.equal(updatedPlayers[0].displayName, 'Host')
  assert.equal(updatedPlayers[0].avatarId, 'avatar_5')
  assert.deepEqual(rootEvents, [])

  for (const member of [viewer, guest, newHost]) {
    assert.equal((await request(member, RoomEvents.LEAVE, { roomId })).ok, true)
  }
})

test('Boardom cookies issue single-use tickets and logout revokes that session across connections', { timeout: 8_000 }, async (t) => {
  const createSession = testAccounts(t)
  const user = { id: 'host', displayName: 'Host', avatarId: 'avatar_4' }
  const first = createSession(user)
  const second = createSession(user)
  const noName = createSession({ id: 'new', displayName: null })
  const uiOrigin = 'https://boardom.example'
  const { origin, newClient } = await startServer(t, { socketAccess: createSocketAccess(), uiOrigin })
  const namespace = `/${VALE_GAME_ID}`

  assert.equal((await postAuth(origin, 'socket-ticket')).status, 401)
  assert.equal((await postAuth(origin, 'socket-ticket', noName.cookie)).status, 401)
  assert.equal((await postAuth(origin, 'socket-ticket', first.cookie, {
    headers: { Origin: 'https://another.example' },
  })).status, 403)

  const ticket = await getTicket(origin, first)
  const socket = await connect(newClient(namespace, {
    transports: ['websocket'], extraHeaders: { Origin: uiOrigin },
    auth: { ticket, userId: 'forged', avatarId: 'avatar_7' },
  }))
  await assert.rejects(connect(newClient(namespace, { auth: { ticket } })), { message: 'UNAUTHORIZED' })
  const { roomDetail } = await request(socket, RoomEvents.CREATE, { name: 'Host room' })
  assert.equal(roomDetail.players[0].avatarId, 'avatar_4')

  const sameSession = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, first) } }))
  const unusedTicket = await getTicket(origin, first)
  const disconnected = [receive(socket, 'disconnect'), receive(sameSession, 'disconnect')]
  assert.equal((await postAuth(origin, 'logout', first.cookie)).status, 204)
  assert.deepEqual(await Promise.all(disconnected), ['io server disconnect', 'io server disconnect'])
  assert.equal((await postAuth(origin, 'socket-ticket', first.cookie)).status, 401)
  await assert.rejects(connect(newClient(namespace, { auth: { ticket: unusedTicket } })), { message: 'UNAUTHORIZED' })

  user.avatarId = 'avatar_5'
  let ticketRequests = 0
  const reconnected = await connect(newClient(namespace, {
    auth(send) {
      ticketRequests++
      void getTicket(origin, second).then((fresh) => send({ ticket: fresh }), () => send({}))
    },
  }))
  const resumed = await request(reconnected, RoomEvents.RESUME, { roomId: roomDetail.id })
  assert.equal(resumed.roomDetail.players[0].displayName, 'Host')
  assert.equal(resumed.roomDetail.players[0].avatarId, 'avatar_5')
  reconnected.disconnect()
  await connect(reconnected)
  assert.equal(ticketRequests, 2)
  assert.ok((await request(reconnected, RoomEvents.RESUME, { roomId: roomDetail.id })).ok)
  assert.ok((await request(reconnected, RoomEvents.LEAVE, { roomId: roomDetail.id })).ok)
})

test('expired tickets are rejected and established sockets close when their account session expires', { timeout: 8_000 }, async (t) => {
  const createSession = testAccounts(t)
  const account = createSession({ id: 'player', displayName: 'Player' })
  let offset = 0
  const { origin, newClient } = await startServer(t, {
    socketAccess: createSocketAccess({ now: () => Date.now() + offset }),
  })
  const namespace = `/${VALE_GAME_ID}`
  const ticket = await getTicket(origin, account)
  offset = 31_000
  await assert.rejects(connect(newClient(namespace, { auth: { ticket } })), { message: 'UNAUTHORIZED' })

  const expiresAt = new Date(Date.now() + 60_000)
  const expiring = createSession({ id: 'expiring', displayName: 'Expiring' }, expiresAt)
  const shortTicket = await getTicket(origin, expiring)
  expiresAt.setTime(Date.now() + offset + 800)
  const socket = await connect(newClient(namespace, { auth: { ticket: shortTicket } }))
  assert.equal(await receive(socket, 'disconnect'), 'io server disconnect')
  assert.equal((await postAuth(origin, 'socket-ticket', expiring.cookie)).status, 401)
})

test('shared room membership blocks renames and room entry refreshes older lobby identities', { timeout: 8_000 }, async (t) => {
  const createSession = testAccounts(t)
  const host = { id: 'name-host', displayName: 'Host' }
  const viewer = { id: 'name-viewer', displayName: 'Viewer' }
  const spectator = { id: 'name-spectator', displayName: 'Spectator' }
  const users = new Map([host, viewer, spectator].map((user) => [user.id, user]))
  const memberships = new Map()
  const hostAccount = createSession(host)
  const otherHostSession = createSession(host)
  const viewerAccount = createSession(viewer)
  const spectatorAccount = createSession(spectator)
  t.mock.method(User, 'exists', ({ _id }) => typeof _id === 'string'
    ? Promise.resolve(users.has(_id))
    : { collation: async () => null })
  t.mock.method(User, 'findOneAndUpdate', async ({ _id, $expr }, update) => {
    assert.deepEqual($expr, outsideRoomFilter.$expr)
    if (memberships.has(_id)) return null
    const user = users.get(_id)
    if (Array.isArray(update)) {
      memberships.set(_id, update[0].$set.roomMembership.token)
      return { ...user }
    }
    return Object.assign(user, update.$set)
  })
  t.mock.method(User, 'updateOne', async ({ _id, 'roomMembership.token': token }, { $unset }) => {
    assert.equal($unset.roomMembership, 1)
    if (memberships.get(_id) === token) memberships.delete(_id)
  })
  t.mock.method(User, 'findByIdAndUpdate', async (_id, { $set }) => Object.assign(host, $set))
  const { origin, newClient } = await startServer(t, { socketAccess: createSocketAccess(), acquireMembership: acquireRoomMembership })
  const profileWorker = await startServer(t, {})
  const namespace = `/${VALE_GAME_ID}`
  const hostSocket = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, hostAccount) } }))
  const viewerSocket = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, viewerAccount) } }))

  function edit(account, changes) {
    return postAuth(profileWorker.origin, 'profile', account.cookie, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    })
  }

  memberships.set(host.id, 'room-on-another-worker')
  const remoteRename = await edit(otherHostSession, { displayName: 'New Name' })
  assert.equal(remoteRename.status, 409)
  assert.deepEqual(await remoteRename.json(), { error: 'displayNameChangeUnavailable' })
  const remoteRoom = await request(hostSocket, RoomEvents.CREATE, { name: 'Remote membership check' })
  assert.equal(remoteRoom.code, 'ROOM_MEMBERSHIP_UNAVAILABLE')
  memberships.delete(host.id)

  const { roomDetail: { id: roomId } } = await request(hostSocket, RoomEvents.CREATE, {
    name: 'Display names', maxPlayers: 2, allowSpectators: true,
  })
  assert.ok((await request(viewerSocket, RoomEvents.JOIN, { roomId })).ok)
  const spectatorSocket = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, spectatorAccount) } }))
  const joined = await request(spectatorSocket, RoomEvents.JOIN, { roomId })
  assert.equal(joined.roomDetail.spectators[0].userId, spectator.id)

  for (const account of [otherHostSession, viewerAccount, spectatorAccount]) {
    const response = await edit(account, { displayName: 'New Name' })
    assert.equal(response.status, 409)
    assert.deepEqual(await response.json(), { error: 'displayNameChangeUnavailable' })
  }
  const avatar = await edit(otherHostSession, { avatarId: 'avatar_5' })
  assert.equal(avatar.status, 200)
  assert.equal((await avatar.json()).user.avatarId, 'avatar_5')

  const reconnecting = receive(viewerSocket, RoomEvents.PLAYER_RECONNECTING)
  hostSocket.disconnect()
  await reconnecting
  const duringReconnect = await edit(otherHostSession, { displayName: 'New Name' })
  assert.equal(duringReconnect.status, 409)
  assert.deepEqual(await duringReconnect.json(), { error: 'displayNameChangeUnavailable' })
  assert.equal(host.displayName, 'Host')

  hostSocket.auth = { ticket: await getTicket(origin, hostAccount) }
  await connect(hostSocket)
  assert.ok((await request(hostSocket, RoomEvents.RESUME, { roomId })).ok)
  assert.ok((await request(hostSocket, RoomEvents.LEAVE, { roomId })).ok)

  const renamed = await edit(otherHostSession, { displayName: 'New Name' })
  assert.equal(renamed.status, 200)
  assert.equal((await renamed.json()).user.displayName, 'New Name')
  const rejoined = await request(hostSocket, RoomEvents.JOIN, { roomId })
  assert.equal(rejoined.roomDetail.players.find(({ userId }) => userId === host.id).displayName, 'New Name')
  assert.ok((await request(hostSocket, RoomEvents.LEAVE, { roomId })).ok)
  assert.ok((await request(spectatorSocket, RoomEvents.LEAVE, { roomId })).ok)
  assert.ok((await request(viewerSocket, RoomEvents.LEAVE, { roomId })).ok)
})

test('account deletion clears Vale connections, room membership and chat while other accounts retain access', { timeout: 8_000 }, async (t) => {
  const createSession = testAccounts(t)
  const hostAccount = createSession({ id: 'host', displayName: 'Host' })
  const guestAccount = createSession({ id: 'guest', displayName: 'Guest' })
  const { origin, newClient } = await startServer(t, { socketAccess: createSocketAccess() })
  const namespace = `/${VALE_GAME_ID}`
  const host = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, hostAccount) } }))
  const guest = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, guestAccount) } }))
  const { roomDetail: { id: roomId } } = await request(host, RoomEvents.CREATE, { name: 'Deletion test' })
  assert.ok((await request(guest, RoomEvents.JOIN, { roomId })).ok)
  assert.ok((await request(host, ChatEvents.SEND, { roomId, text: 'Host message', requestId: 'a' })).ok)
  assert.ok((await request(guest, ChatEvents.SEND, { roomId, text: 'Guest message', requestId: 'b' })).ok)
  const disconnected = receive(host, 'disconnect')
  const left = receive(guest, RoomEvents.LEFT)
  const deleted = await postAuth(origin, 'profile/delete', hostAccount.cookie, {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmed: true }),
  })
  assert.equal(deleted.status, 204)
  assert.equal(await disconnected, 'io server disconnect')
  assert.deepEqual((await left).roomDetail.players.map(({ userId }) => userId), ['guest'])
  const history = await request(guest, ChatEvents.HISTORY, { roomId })
  assert.deepEqual(history.entries.map(({ userId }) => userId), ['guest', 'guest'])
  assert.ok((await request(guest, ChatEvents.SEND, { roomId, text: 'Still here', requestId: 'c' })).ok)
  const updated = await request(guest, ChatEvents.HISTORY, { roomId })
  assert.ok(updated.entries.at(-1).id > history.entries.at(-1).id)
  assert.equal((await postAuth(origin, 'socket-ticket', hostAccount.cookie)).status, 401)
  assert.ok((await request(guest, RoomEvents.LEAVE, { roomId })).ok)
})

test('a password change preserves the current session and revokes sockets and tickets for other sessions', { timeout: 8_000 }, async (t) => {
  const createSession = testAccounts(t)
  const currentPassword = 'old-password'
  const user = { id: 'player', displayName: 'Player', provider: 'Boardom', passwordHash: await hashPassword(currentPassword) }
  const current = createSession(user)
  const other = createSession(user)
  const { origin, newClient } = await startServer(t, { socketAccess: createSocketAccess() })
  const namespace = `/${VALE_GAME_ID}`
  const currentSocket = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, current) } }))
  const otherSocket = await connect(newClient(namespace, { auth: { ticket: await getTicket(origin, other) } }))
  const unusedTicket = await getTicket(origin, other)
  const disconnected = receive(otherSocket, 'disconnect')

  const changed = await postAuth(origin, 'profile/password', current.cookie, {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword: 'new-password' }),
  })
  assert.equal(changed.status, 204)
  assert.equal(await disconnected, 'io server disconnect')
  const lobbyRooms = receive(currentSocket, LobbyEvents.ROOMS)
  currentSocket.emit(LobbyEvents.GET_ROOMS)
  assert.deepEqual(await lobbyRooms, [])
  assert.equal((await postAuth(origin, 'socket-ticket', current.cookie)).status, 200)
  assert.equal((await postAuth(origin, 'socket-ticket', other.cookie)).status, 401)
  await assert.rejects(connect(newClient(namespace, { auth: { ticket: unusedTicket } })), { message: 'UNAUTHORIZED' })
})
