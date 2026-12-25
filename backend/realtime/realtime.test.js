import assert from "node:assert/strict";
import crypto, { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { syncBuiltinESMExports } from "node:module";
import test from "node:test";
import express from "express";
import mongoose from "mongoose";
import { io as connectSocket } from "socket.io-client";
import { respondToFriendRequest, sendFriendRequest } from "../auth/friends.js";
import { hashPassword } from "../auth/passwords.js";
import { tokenHash } from "../auth/sessions.js";
import { getBoard } from "../games/splendor/board.js";
import { developmentCards, nobles } from "../games/splendor/catalog.js";
import { SPLENDOR_GAME_ID } from "../games/splendor/results.js";
import { splendorRooms } from "../games/splendor/rooms.js";
import { SplendorGameEvents } from "../../shared/splendor-game.mjs";
import { SPLENDOR_START_EVENT } from "../../shared/splendor-room.mjs";
import {
	CODENAMES_GAME_ID,
	CODENAMES_STARTED_EVENT,
	CODENAMES_WAITING_EVENT,
} from "../../shared/codenames-room.mjs";
import {
	achievementAvatar,
	AVATARS_UNLOCKED_EVENT,
	AVATAR_SEEN_EVENT,
} from "../../shared/avatars.mjs";
import { recordRoomCreation } from "../auth/avatar-unlocks.js";
import { SECRET_HITLER_GAME_ID } from "../../shared/secret-hitler-room.mjs";
import { COUP_GAME_ID } from "../../shared/coup-room.mjs";
import { COUP_FEEDBACK_MS, CoupGameEvents } from "../../shared/coup-game.mjs";
import { EXPLODING_KITTENS_GAME_ID } from "../../shared/exploding-kittens-room.mjs";
import { EXPLODING_KITTENS_FEEDBACK, ExplodingKittensGameEvents } from "../../shared/exploding-kittens-game.mjs";
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from "../../shared/game-timer.mjs";
import {
	SECRET_HITLER_EXECUTIVE_FEEDBACK_MS,
	SECRET_HITLER_ROUND_FEEDBACK_MS,
	SecretHitlerGameEvents,
} from "../../shared/secret-hitler-game.mjs";
import {
	CodenamesGameEvents,
	CodenamesSpymasterChatEvents,
} from "../../shared/codenames-game.mjs";
import {
	ChatEvents,
	GameEvents,
	LobbyEvents,
	RoomEvents,
} from "../games/vale-of-eternity/socket/contracts.js";
import { VALE_GAME_ID } from "../games/vale-of-eternity/socket/game-id.js";
import {
	createGame,
	getGame,
} from "../games/vale-of-eternity/socket/store/game.js";
import { getRoom } from "../games/vale-of-eternity/socket/store/rooms.js";
import { RECONNECT_GRACE_MS } from "../games/vale-of-eternity/socket/store/sessions.js";
import {
	beginTransaction,
	getTransaction,
} from "../games/vale-of-eternity/socket/store/transactions.js";
import AuthSession from "../models/AuthSession.js";
import CompletedMatch from "../models/CompletedMatch.js";
import DirectMessage from "../models/DirectMessage.js";
import FriendRoomRequest from "../models/FriendRoomRequest.js";
import Friendship from "../models/Friendship.js";
import User from "../models/User.js";
import { authRouter } from "../routes/authRoutes.js";
import { roomPreviewRouter } from "../routes/roomPreviewRoutes.js";
import {
	attachGameSockets,
	removeGameAccount,
	updateGameAvatar,
} from "./index.js";
import { acquireRoomMembership, outsideRoomFilter } from "./room-membership.js";
import { findRoomPeer } from "./room-profile.js";
import { friendPresence, registerFriendsSockets } from "./friends.js";
import { createSocketAccess } from "./socket-access.js";

async function startServer(
	t,
	{
		socketAccess,
		acquireMembership = null,
		enableFriends = false,
		friendsRealtime,
		...options
	},
) {
	const app = express();
	app.get("/", (_request, response) => response.send("Boardom"));
	app.locals.authOrigin = options.uiOrigin;
	app.locals.socketAccess = socketAccess;
	app.use("/api/auth", authRouter);
	app.use("/api/rooms", roomPreviewRouter);
	const httpServer = createServer(app);
	const io = attachGameSockets(httpServer, {
		resolveIdentity: socketAccess?.resolveIdentity,
		acquireMembership,
		...options,
	});
	app.locals.removeGameAccount = (userId) => removeGameAccount(io, userId);
	app.locals.friendsRealtime = enableFriends
		? registerFriendsSockets(io.of("/friends"), options.resolveIdentity)
		: friendsRealtime;
	app.locals.updateGameAvatar = (userId, avatarId) =>
		updateGameAvatar(io, userId, avatarId);
	const clients = [];
	t.after(async () => {
		for (const client of clients) client.disconnect();
		await io.close();
	});
	httpServer.listen(0, "127.0.0.1");
	await once(httpServer, "listening");

	const origin = `http://127.0.0.1:${httpServer.address().port}`;
	return {
		origin,
		friendsRealtime: app.locals.friendsRealtime,
		newClient(namespace, options) {
			const socket = connectSocket(`${origin}${namespace}`, {
				autoConnect: false,
				reconnection: false,
				timeout: 1_500,
				...options,
			});
			clients.push(socket);
			return socket;
		},
	};
}

function receive(socket, event) {
	return new Promise((resolve) => socket.once(event, resolve));
}

function receiveCoupPhase(socket, phase) {
	return new Promise((resolve) => {
		const listener = ({ state }) => {
			if (state?.phase !== phase) return;
			socket.off(CoupGameEvents.STATE, listener);
			resolve(state);
		};
		socket.on(CoupGameEvents.STATE, listener);
	});
}

function receiveExplodingKittensPhase(socket, phase) {
	return new Promise((resolve) => {
		const listener = ({ state }) => {
			if (state?.phase !== phase) return;
			socket.off(ExplodingKittensGameEvents.STATE, listener);
			resolve(state);
		};
		socket.on(ExplodingKittensGameEvents.STATE, listener);
	});
}

function receiveCodenamesPhase(socket, phase) {
	return new Promise((resolve) => {
		const listener = ({ state }) => {
			if (state?.phase !== phase) return;
			socket.off(CodenamesGameEvents.STATE, listener);
			resolve(state);
		};
		socket.on(CodenamesGameEvents.STATE, listener);
	});
}

function receiveSecretHitlerPhase(socket, ...phases) {
	return new Promise((resolve) => {
		const listener = ({ state }) => {
			if (!state || !phases.includes(state.phase)) return;
			socket.off(SecretHitlerGameEvents.STATE, listener);
			resolve(state);
		};
		socket.on(SecretHitlerGameEvents.STATE, listener);
	});
}

async function connect(socket) {
	const connected = new Promise((resolve, reject) => {
		socket.once("connect", resolve);
		socket.once("connect_error", reject);
	});
	socket.connect();
	await connected;
	return socket;
}

function request(socket, event, payload) {
	return socket.timeout(1_500).emitWithAck(event, payload);
}

test("Exploding Kittens sockets deal private views, support reconnect and rotate a rematch", { timeout: 8_000 }, async (t) => {
	const { newClient } = await startServer(t, {
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
	});
	const open = ticket => connect(newClient(`/${EXPLODING_KITTENS_GAME_ID}`, { auth: { ticket } }));
	const [host, initialGuest, watcher] = await Promise.all(["ek-host", "ek-guest", "ek-watcher"].map(open));
	const create = await request(host, RoomEvents.CREATE, {
		name: "Party Pack", maxPlayers: 10, allowSpectators: true, pace: "chill",
	});
	assert.equal(create.ok, true);
	const roomId = create.roomDetail.id;
	const send = (socket, event, payload = {}) => request(socket, event, { roomId, ...payload });
	const read = async socket => (await send(socket, ExplodingKittensGameEvents.REQUEST_STATE)).state;
	const act = (socket, state, action, commandId = randomUUID()) =>
		send(socket, ExplodingKittensGameEvents.ACTION, { matchId: state.matchId, decisionId: state.decisionId, commandId, action });
	assert.equal((await send(initialGuest, RoomEvents.JOIN)).roomDetail.deckBracket, "paw");
	assert.equal((await send(initialGuest, ExplodingKittensGameEvents.START)).code, "NOT_HOST");
	assert.equal((await send(host, ExplodingKittensGameEvents.START)).code, "PLAYERS_NOT_READY");
	assert.equal((await send(initialGuest, RoomEvents.READY, { isReady: true })).ok, true);
	const firstTurn = receiveExplodingKittensPhase(host, "turn");
	assert.equal((await send(host, ExplodingKittensGameEvents.START)).ok, true);
	assert.equal((await send(watcher, RoomEvents.JOIN)).roomDetail.spectators[0].userId, "ek-watcher");
	await firstTurn;
	const [active, other, publicView] = await Promise.all([read(host), read(initialGuest), read(watcher)]);
	assert.equal(active.activePlayerId, "ek-host");
	assert.equal(active.drawCount, 29);
	assert.equal(active.timer, null);
	assert.equal(active.hand.length, 8);
	assert.equal(other.hand.length, 8);
	assert.equal(other.choice, null);
	assert.deepEqual(publicView.hand, []);
	assert.equal(publicView.choice, null);
	assert.ok(!active.hand.some(card => JSON.stringify(publicView).includes(card.id)));
	assert.ok(!other.hand.some(card => JSON.stringify(active).includes(card.id)));
	const watch = (socket, userId) => send(socket, ExplodingKittensGameEvents.WATCH_PLAYER, { matchId: active.matchId, userId });
	assert.equal((await watch(host, "ek-guest")).code, "NOT_A_SPECTATOR");
	assert.equal((await watch(watcher, "missing-player")).code, "INVALID_PLAYER");
	assert.equal((await watch(watcher, "ek-host")).ok, true);
	const hostPerspective = await read(watcher);
	assert.deepEqual(hostPerspective.watching, { userId: "ek-host", hand: active.hand, choice: active.choice });
	assert.deepEqual(hostPerspective.hand, []);
	assert.equal(hostPerspective.choice, null);
	assert.equal((await watch(watcher, "ek-guest")).ok, true);
	const guestPerspective = await read(watcher);
	assert.deepEqual(guestPerspective.watching.hand, other.hand);
	assert.ok(!active.hand.some(card => JSON.stringify(guestPerspective).includes(card.id)));
	assert.equal((await watch(watcher, null)).ok, true);
	assert.equal((await read(watcher)).watching, null);
	assert.equal((await act(watcher, active, { type: "draw" })).code, "NOT_A_PLAYER");
	assert.equal((await act(initialGuest, active, { type: "draw" })).code, "NOT_YOUR_DECISION");
	const drew = await act(host, active, { type: "draw" }, "first-draw");
	assert.equal(drew.ok, true);
	assert.deepEqual(await act(host, active, { type: "draw" }, "first-draw"), drew);
	assert.equal((await act(host, active, { type: "pass" }, "first-draw")).code, "COMMAND_ID_REUSED");
	assert.equal((await read(watcher)).drawCount, 28);
	const disconnected = receive(host, RoomEvents.PLAYER_RECONNECTING);
	initialGuest.disconnect();
	await disconnected;
	const guest = await open("ek-guest");
	assert.equal((await send(guest, RoomEvents.RESUME)).ok, true);
	assert.deepEqual((await read(guest)).hand, other.hand);
	assert.equal((await send(guest, RoomEvents.LEAVE)).ok, true);
	const finished = await read(host);
	assert.equal(finished.result.winnerId, "ek-host");
	assert.equal(finished.result.placements[1].reason, "forfeit");
	assert.equal((await act(host, finished, { type: "return-to-waiting" })).ok, true);
	const rematchGuest = await open("ek-rematch-guest");
	assert.equal((await send(rematchGuest, RoomEvents.JOIN)).ok, true);
	assert.equal((await send(rematchGuest, RoomEvents.READY, { isReady: true })).ok, true);
	const nextTurn = receiveExplodingKittensPhase(host, "turn");
	const rematch = await send(host, ExplodingKittensGameEvents.START);
	assert.equal(rematch.ok, true);
	assert.notEqual(rematch.matchId, active.matchId);
	assert.equal((await nextTurn).activePlayerId, "ek-rematch-guest");
	assert.equal((await read(watcher)).matchId, rematch.matchId);
	assert.equal((await act(host, active, { type: "draw" })).code, "STALE_MATCH");
});

test("Exploding Kittens local practice adds playable bots without adding room members", { timeout: 12_000 }, async (t) => {
	const oldFlag = process.env.EXPLODING_KITTENS_TEST_BOTS;
	const oldMode = process.env.NODE_ENV;
	t.after(() => {
		if (oldFlag === undefined) delete process.env.EXPLODING_KITTENS_TEST_BOTS;
		else process.env.EXPLODING_KITTENS_TEST_BOTS = oldFlag;
		if (oldMode === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = oldMode;
	});
	process.env.NODE_ENV = "production";
	process.env.EXPLODING_KITTENS_TEST_BOTS = "1";
	const { newClient } = await startServer(t, {
		resolveIdentity: () => ({ userId: "ek-practice-host", displayName: "Practice host" }),
	});
	const host = await connect(newClient("/exploding-kittens"));
	const { roomDetail } = await request(host, RoomEvents.CREATE, { name: "Local practice", maxPlayers: 2 });
	assert.equal(roomDetail.testBotsEnabled, false);
	const send = (event, body = {}) => request(host, event, { roomId: roomDetail.id, ...body });
	assert.equal((await send(ExplodingKittensGameEvents.START, { fillBots: true })).code, "TEST_BOTS_DISABLED");
	process.env.NODE_ENV = "test";
	const initial = receiveExplodingKittensPhase(host, "turn");
	assert.equal((await send(ExplodingKittensGameEvents.START, { fillBots: true })).ok, true);
	const setup = await initial;
	assert.equal(setup.drawCount, 29);
	assert.equal(setup.seats.filter(seat => seat.isBot).length, 1);
	assert.equal(setup.activePlayerId, "ek-practice-host");
	const act = (state, action) => send(ExplodingKittensGameEvents.ACTION, {
		matchId: state.matchId, decisionId: state.decisionId, commandId: randomUUID(), action,
	});
	assert.equal((await act(setup, { type: "draw" })).ok, true);
	let state = (await send(ExplodingKittensGameEvents.REQUEST_STATE)).state;
	if (state.feedback?.beat === "reveal") {
		state = await receiveExplodingKittensPhase(host, "insert");
		assert.equal((await act(state, { type: "insert", position: state.choice.positions })).ok, true);
		state = await receiveExplodingKittensPhase(host, "turn");
	}
	const botId = setup.seats.find(seat => seat.isBot).userId;
	assert.equal(state.activePlayerId, botId);
	const stepped = receive(host, ExplodingKittensGameEvents.STATE);
	assert.ok((await stepped).state.revision > state.revision);
	const seats = (await send(RoomEvents.RESUME)).roomDetail.players;
	assert.deepEqual(seats.map(seat => seat.userId), ["ek-practice-host"]);
	assert.equal((await send(RoomEvents.VOTE_START, { kind: "end-early" })).ok, true);
	assert.equal((await send(ExplodingKittensGameEvents.REQUEST_STATE)).state.result.reason, "end-early");
});

test("Exploding Kittens reaction clocks expire silently and turn clocks cue only the owner", { timeout: 8_000 }, async (t) => {
	const { newClient } = await startServer(t, {
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
	});
	const open = ticket => connect(newClient(`/${EXPLODING_KITTENS_GAME_ID}`, { auth: { ticket } }));
	const [host, guest] = await Promise.all(["ek-clock-host", "ek-clock-guest"].map(open));
	const { roomDetail: { id: roomId } } = await request(host, RoomEvents.CREATE, { name: "Fast Party Pack", maxPlayers: 2, pace: "fast" });
	const send = (socket, event, payload = {}) => request(socket, event, { roomId, ...payload });
	const read = async socket => (await send(socket, ExplodingKittensGameEvents.REQUEST_STATE)).state;
	assert.equal((await send(guest, RoomEvents.JOIN)).ok, true);
	assert.equal((await send(guest, RoomEvents.READY, { isReady: true })).ok, true);
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
	// Deal a Shuffle card to the host so the reaction resolves back to the same turn.
	const pickCard = t.mock.method(crypto, "randomInt", count => 13 % count);
	syncBuiltinESMExports();
	t.after(() => {
		pickCard.mock.restore();
		syncBuiltinESMExports();
	});
	assert.equal((await send(host, ExplodingKittensGameEvents.START)).ok, true);
	t.mock.timers.tick(EXPLODING_KITTENS_FEEDBACK.deal);
	const initial = await read(host);
	const shuffle = initial.hand.find(card => card.kind === "shuffle");
	let otherCues = 0;
	guest.on(GAME_TIMER_EXPIRED, () => otherCues++);
	assert.equal((await send(host, ExplodingKittensGameEvents.ACTION, {
		matchId: initial.matchId, decisionId: initial.decisionId, commandId: "shuffle",
		action: { type: "play-card", cardId: shuffle.id },
	})).ok, true);
	const reaction = await read(guest);
	assert.equal(reaction.phase, "reaction");
	assert.equal(reaction.timer.isOwner, true);
	t.mock.timers.tick(reaction.timer.remainingMs);
	assert.equal((await read(guest)).timer.expired, true);
	assert.equal(otherCues, 0);
	t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS);
	const turn = await read(host);
	assert.equal(turn.phase, "turn");
	const { matchId, decisionId, drawCount } = turn;
	assert.equal(turn.timer.durationMs, 30_000);
	const expiration = receive(host, GAME_TIMER_EXPIRED);
	t.mock.timers.tick(turn.timer.durationMs);
	assert.equal((await expiration).decisionId, decisionId);
	assert.equal(otherCues, 0);
	assert.equal((await read(guest)).timer.expired, true);
	const late = await send(host, ExplodingKittensGameEvents.ACTION, { matchId, decisionId, commandId: "late", action: { type: "draw" } });
	assert.equal(late.code, "TIME_EXPIRED");
	assert.equal((await read(host)).drawCount, drawCount);
	const vote = receive(guest, RoomEvents.VOTE_STATE);
	assert.equal((await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).ok, true);
	const { vote: voteState } = await vote;
	assert.equal((await send(guest, RoomEvents.VOTE_CAST, { voteId: voteState.id, yes: true })).ok, true);
	t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS + EXPLODING_KITTENS_FEEDBACK.reveal);
	const ended = await read(host);
	assert.equal(ended.result.reason, "end-early");
	assert.equal(ended.drawCount, drawCount);
});

test("Coup lobby creates and edits waiting rooms with private and spectator access", { timeout: 8_000 }, async (t) => {
	const { newClient } = await startServer(t, {
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
	});
	const [host, guest, spectator] = await Promise.all(
		["coup-host", "coup-guest", "coup-spectator"].map(ticket =>
			connect(newClient(`/${COUP_GAME_ID}`, { auth: { ticket } })),
		),
	);
	const settings = { name: "Coup waiting room", maxPlayers: 2, password: "test-room", isPublic: false, allowSpectators: true };
	for (const unsupported of [{ pace: "chill" }, { seatOrder: "fixed" }, { firstPlayerMode: "loser-first" }]) {
		const result = await request(host, RoomEvents.CREATE, { ...settings, ...unsupported });
		assert.equal(result.code, "INVALID_PAYLOAD");
	}
	const { roomDetail } = await request(host, RoomEvents.CREATE, settings);
	const { id: roomId } = roomDetail;
	assert.equal(roomDetail.status, "waiting");
	assert.equal(roomDetail.pace, "slow");
	assert.equal(roomDetail.seatOrder, "in-order");
	assert.equal(roomDetail.firstPlayerMode, "rotating");
	assert.equal(roomDetail.isPrivate, true);
	assert.equal(Object.hasOwn(roomDetail, "password"), false);

	const lobby = receive(guest, LobbyEvents.ROOMS);
	guest.emit(LobbyEvents.GET_ROOMS);
	const [listed] = await lobby;
	assert.equal(listed.id, roomId);
	assert.equal(listed.pace, "slow");
	assert.equal(Object.hasOwn(listed, "password"), false);
	assert.equal(Object.hasOwn(listed, "inviteToken"), false);
	const send = (socket, event, payload = {}) => request(socket, event, { roomId, ...payload });
	assert.equal((await send(guest, RoomEvents.JOIN, { password: "wrong" })).code, "WRONG_PASSWORD");
	assert.equal((await send(guest, RoomEvents.JOIN, { password: settings.password })).ok, true);
	const spectating = await send(spectator, RoomEvents.JOIN, { password: settings.password });
	assert.deepEqual(spectating.roomDetail.spectators.map(member => member.userId), ["coup-spectator"]);
	assert.equal((await send(spectator, RoomEvents.SET_ROLE, { role: "player" })).code, "ROOM_FULL");
	assert.equal((await send(guest, RoomEvents.READY, { isReady: true })).ok, true);

	assert.equal((await send(guest, RoomEvents.UPDATE, { pace: "fast" })).code, "NOT_HOST");
	assert.equal((await send(host, RoomEvents.UPDATE, { pace: "timed" })).code, "INVALID_PAYLOAD");
	assert.equal((await send(host, RoomEvents.UPDATE, { pace: "fast", seatOrder: "random", firstPlayerMode: "randomized" })).ok, true);
	assert.equal((await send(host, RoomEvents.SHUFFLE_SEATS)).ok, true);
	const resumed = await send(guest, RoomEvents.RESUME);
	assert.equal(resumed.roomDetail.pace, "fast");
	assert.equal(resumed.roomDetail.seatOrder, "random");
	assert.equal(resumed.roomDetail.firstPlayerMode, "randomized");
	assert.equal(resumed.roomDetail.hostUserId, "coup-host");
	assert.equal(resumed.roomDetail.players.find(member => member.userId === "coup-guest").isReady, true);
	assert.equal((await send(host, RoomEvents.UPDATE, { allowSpectators: false })).code, "CONFIRM_REMOVE_SPECTATORS");
	const removal = receive(spectator, RoomEvents.SPECTATING_DISABLED);
	assert.equal((await send(host, RoomEvents.UPDATE, { allowSpectators: false, confirmRemoveSpectators: true })).ok, true);
	assert.equal((await removal).roomId, roomId);
	assert.equal((await send(spectator, RoomEvents.RESUME)).code, "NOT_IN_ROOM");
	assert.equal((await send(guest, RoomEvents.LEAVE)).ok, true);
	assert.equal((await send(host, RoomEvents.LEAVE)).ok, true);
});

test("Coup local practice fills open seats, waits before making bot choices, and returns to the human roster", { timeout: 8_000 }, async (t) => {
	const oldFlag = process.env.COUP_TEST_BOTS;
	const oldMode = process.env.NODE_ENV;
	t.after(() => {
		if (oldFlag === undefined) delete process.env.COUP_TEST_BOTS;
		else process.env.COUP_TEST_BOTS = oldFlag;
		if (oldMode === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = oldMode;
	});
	process.env.NODE_ENV = "production";
	process.env.COUP_TEST_BOTS = "1";
	const { newClient } = await startServer(t, {
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
	});
	const [host, spectator] = await Promise.all(["coup-bot-host", "coup-bot-watcher"].map(ticket =>
		connect(newClient("/coup", { auth: { ticket } })),
	));
	const { roomDetail } = await request(host, RoomEvents.CREATE, {
		name: "Coup practice", maxPlayers: 4, pace: "fast", allowSpectators: true,
	});
	const roomId = roomDetail.id;
	const send = (socket, event, payload = {}) => request(socket, event, { roomId, ...payload });
	const read = (socket = host) => send(socket, CoupGameEvents.REQUEST_STATE).then(({ state }) => state);
	assert.equal(roomDetail.testBotsEnabled, false);
	assert.equal((await send(host, CoupGameEvents.START, { fillBots: true })).code, "TEST_BOTS_DISABLED");
	process.env.NODE_ENV = "development";
	assert.equal((await send(host, RoomEvents.RESUME)).roomDetail.botStartIssue, null);
	assert.equal((await send(host, CoupGameEvents.START)).code, "INVALID_PLAYER_COUNT");

	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
	const { matchId } = await send(host, CoupGameEvents.START, { fillBots: true });
	const start = await read();
	assert.equal(start.matchId, matchId);
	assert.equal(start.seats.filter(({ isBot }) => isBot).length, 3);
	assert.equal(start.turnOwnerId, "coup-bot-host");
	assert.equal((await send(spectator, RoomEvents.JOIN)).roomDetail.spectators.length, 1);
	const spectatorState = await read(spectator);
	assert.ok(spectatorState.seats.every(({ influence }) => influence.every(({ kind, role }) => kind === "active" && role)));
	const act = (decisionId, action) =>
		send(host, CoupGameEvents.ACTION, { matchId, decisionId, commandId: randomUUID(), action });
	assert.equal((await act(start.decisionId, { type: "declare", action: "exchange" })).ok, true);
	const declaration = await read();
	assert.equal(declaration.phase, "feedback");
	assert.equal(declaration.timer, null);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	const responding = await read();
	assert.equal(responding.responderIds.length, 3);
	t.mock.timers.tick(1100);
	assert.equal((await read()).revision, responding.revision);
	t.mock.timers.tick(3000);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	const exchange = await read();
	assert.equal(exchange.phase, "exchange");
	assert.equal((await act(exchange.decisionId, { type: "finish-exchange", keep: [0, 1] })).ok, true);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	const firstBotTurn = await read();
	assert.equal(firstBotTurn.seats.find(({ userId }) => userId === firstBotTurn.turnOwnerId).isBot, true);
	t.mock.timers.tick(1799);
	assert.equal((await read()).revision, firstBotTurn.revision);
	t.mock.timers.tick(3101);
	const botMoved = await read();
	assert.ok(botMoved.history.some(({ type, actorId }) => type === "declared" && actorId === firstBotTurn.turnOwnerId));
	assert.equal((await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).ok, true);
	const finished = await read();
	assert.equal(finished.result.reason, "aborted");
	t.mock.timers.tick(6000);
	assert.deepEqual(await read(), finished);
	t.mock.timers.reset();
	assert.equal((await send(host, CoupGameEvents.ACTION, { matchId, action: { type: "return-to-waiting" } })).ok, true);
	const waiting = (await send(host, RoomEvents.RESUME)).roomDetail;
	assert.equal(waiting.status, "waiting");
	assert.deepEqual(waiting.players.map(({ userId }) => userId), ["coup-bot-host"]);
	assert.equal((await send(host, CoupGameEvents.START, { fillBots: true })).ok, true);
	const rematch = await read();
	assert.notEqual(rematch.matchId, matchId);
	assert.equal(rematch.seats[1].userId, rematch.turnOwnerId);
	assert.equal((await send(host, RoomEvents.LEAVE)).ok, true);
	assert.equal((await read(spectator)).result.reason, "aborted");
	assert.equal((await send(spectator, RoomEvents.LEAVE)).ok, true);
});

test("Coup sockets authorize spectator hands and chat, arbitrate responses, and recover decisions on reconnect", { timeout: 16_000 }, async (t) => {
	const { newClient } = await startServer(t, {
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
	});
	const open = (ticket) => connect(newClient("/coup", { auth: { ticket } }));
	const [initialHost, first, second, third, spectator] = await Promise.all(
		["coup-match-host", "coup-match-first", "coup-match-second", "coup-match-third", "coup-match-spectator"].map(open),
	);
	let host = initialHost;
	const { roomDetail: { id: roomId } } = await request(host, RoomEvents.CREATE, {
		name: "Coup match", maxPlayers: 4, pace: "fast", allowSpectators: true,
	});
	const send = (socket, event, payload = {}) => request(socket, event, { roomId, ...payload });
	const read = async (socket) => (await send(socket, CoupGameEvents.REQUEST_STATE)).state;
	const act = (socket, { matchId, decisionId }, action, commandId = randomUUID()) =>
		send(socket, CoupGameEvents.ACTION, { matchId, decisionId, commandId, action });
	const post = (socket, text) => send(socket, ChatEvents.SEND, { text, requestId: randomUUID() });
	for (const guest of [first, second, third, spectator]) assert.equal((await send(guest, RoomEvents.JOIN)).ok, true);
	assert.equal((await post(spectator, "Before the match")).ok, true);
	assert.equal((await send(first, CoupGameEvents.START)).code, "NOT_HOST");
	assert.equal((await send(host, CoupGameEvents.START)).code, "PLAYERS_NOT_READY");
	for (const player of [first, second, third]) {
		assert.equal((await send(player, RoomEvents.READY, { isReady: true })).ok, true);
	}
	assert.equal((await send(host, CoupGameEvents.START)).ok, true);
	const initial = await read(host);
	assert.equal(initial.timer.durationMs, 25_000);
	assert.ok(initial.seats.slice(1).every(({ influence }) => influence.every((card) => card.kind === "face-down" && !("role" in card))));
	assert.equal((await post(spectator, "Blocked during play")).code, "CHAT_READ_ONLY");
	assert.equal((await post(host, "Table discussion")).ok, true);
	const { entries } = await send(spectator, ChatEvents.HISTORY);
	assert.deepEqual(entries.filter(({ kind }) => kind === "message").map(({ text }) => text), ["Before the match", "Table discussion"]);
	const broadcast = receiveCoupPhase(spectator, "action-challenge");
	const declared = await act(host, initial, { type: "declare", action: "tax" }, "declare-tax");
	assert.deepEqual(await act(host, initial, { type: "declare", action: "tax" }, "declare-tax"), declared);
	assert.equal((await act(host, initial, { type: "declare", action: "tax" })).code, "STALE_DECISION");
	const publicView = await broadcast;
	assert.equal(publicView.choice, null);
	assert.ok(publicView.seats.every(({ influence }) => influence.every(({ kind, role }) => kind === "active" && role)));
	assert.deepEqual(publicView.seats[0].influence, initial.seats[0].influence);
	assert.equal((await send(spectator, RoomEvents.RESUME)).ok, true);
	assert.deepEqual((await read(spectator)).seats, publicView.seats);
	assert.equal(publicView.timer.durationMs, 7_000);
	assert.equal((await act(spectator, publicView, { type: "challenge" })).code, "NOT_A_PLAYER");
	assert.equal((await act(first, publicView, { type: "pass" })).ok, true);

	const reconnecting = receive(host, RoomEvents.PLAYER_RECONNECTING);
	first.disconnect();
	await reconnecting;
	const reconnected = await open("coup-match-first");
	const resumed = receive(reconnected, CoupGameEvents.STATE);
	assert.equal((await send(reconnected, RoomEvents.RESUME)).ok, true);
	const resumedState = (await resumed).state;
	assert.equal(resumedState.timer.endsAt, publicView.timer.endsAt);
	assert.equal(resumedState.timer.ownsClock, false);
	assert.equal(resumedState.hasPassed, true);
	assert.deepEqual(resumedState.seats[1].influence.map(({ kind }) => kind), ["active", "active"]);
	assert.equal((await act(reconnected, publicView, { type: "challenge" })).code, "ALREADY_PASSED");

	const proofReady = receiveCoupPhase(host, "proof");
	const responses = await Promise.all([second, third].map(socket => act(socket, publicView, { type: "challenge" })));
	assert.equal(responses.filter(({ ok }) => ok).length, 1);
	assert.equal(responses.find(({ ok }) => !ok).code, "STALE_DECISION");
	const proof = await proofReady;
	assert.equal(proof.phase, "proof");
	assert.equal(proof.timer.durationMs, 10_000);
	assert.equal((await read(spectator)).choice, null);
	const hostReconnecting = receive(second, RoomEvents.PLAYER_RECONNECTING);
	host.disconnect();
	await hostReconnecting;
	host = await open("coup-match-host");
	const hostResumed = receive(host, CoupGameEvents.STATE);
	assert.equal((await send(host, RoomEvents.RESUME)).ok, true);
	const { state: resumedProof } = await hostResumed;
	assert.ok(resumedProof.timer.remainingMs > 0);
	assert.ok(resumedProof.timer.remainingMs <= proof.timer.remainingMs);
	assert.deepEqual(resumedProof, {
		...proof,
		timer: { ...proof.timer, remainingMs: resumedProof.timer.remainingMs },
	});
	const loss = receiveCoupPhase(host, "influence-loss");
	assert.equal((await act(host, proof, { type: "concede" })).ok, true);
	const feedback = await read(spectator);
	assert.equal(feedback.feedback.kind, "challenge-result");
	assert.equal(feedback.timer, null);
	assert.equal(feedback.history.find(({ id }) => id === feedback.feedback.eventId).type, "conceded");
	const nextTurn = receiveCoupPhase(reconnected, "turn");
	assert.equal((await act(host, await loss, { type: "reveal", slot: 0 })).ok, true);

	const next = await nextTurn;
	assert.equal(next.turnOwnerId, "coup-match-first");
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
	assert.equal((await act(reconnected, next, { type: "declare", action: "foreign-aid" })).ok, true);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	const blocking = await read(host);
	assert.equal((await act(host, blocking, { type: "pass" })).ok, true);
	const cues = [host, reconnected, second, third, spectator].map((socket) => {
		const events = [];
		socket.on(GAME_TIMER_EXPIRED, (payload) => events.push(payload));
		return events;
	});
	t.mock.timers.tick(blocking.timer.durationMs);
	assert.equal((await act(second, blocking, { type: "block", role: "duke" })).code, "TIME_EXPIRED");
	assert.equal((await read(third)).timer.expired, true);
	assert.deepEqual(cues.map(events => events.length), [0, 0, 1, 1, 0]);
	assert.equal(cues[2][0].decisionId, blocking.decisionId);
	assert.equal((await send(reconnected, RoomEvents.LEAVE)).ok, true);
	const departed = await read(host);
	assert.equal(departed.turnOwnerId, "coup-match-second");
	assert.equal(departed.seats[1].placement, 4);
	assert.equal(departed.seats[1].coins, 0);
	assert.ok(departed.seats[1].influence.every(({ kind }) => kind === "revealed"));
	t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS);
	assert.deepEqual(await read(host), {
		...departed,
		timer: { ...departed.timer, remainingMs: departed.timer.remainingMs - GAME_TIMER_EXPIRY_DELAY_MS },
	});
	t.mock.timers.tick(departed.timer.durationMs - GAME_TIMER_EXPIRY_DELAY_MS);
	const lockedTurn = await read(host);
	assert.equal(lockedTurn.timer.expired, true);
	assert.equal(lockedTurn.turn, departed.turn);
	t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	t.mock.timers.tick(COUP_FEEDBACK_MS);
	const afterFallback = await read(host);
	assert.equal(afterFallback.turnOwnerId, "coup-match-third");
	assert.equal(afterFallback.seats[2].coins, departed.seats[2].coins + 1);
	t.mock.timers.reset();

	const vote = receive(second, RoomEvents.VOTE_STATE);
	assert.equal((await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).ok, true);
	const { vote: { id: voteId } } = await vote;
	for (const socket of [second, third]) assert.equal((await send(socket, RoomEvents.VOTE_CAST, { voteId, yes: true })).ok, true);
	const finished = await read(spectator);
	assert.equal(finished.result.reason, "aborted");
	assert.equal(finished.result.winnerId, null);
	assert.equal(finished.timer, null);
	assert.equal((await post(spectator, "After the match")).ok, true);
	for (const socket of [host, second, third]) {
		assert.equal((await send(socket, CoupGameEvents.ACTION, {
			matchId: initial.matchId, action: { type: "return-to-waiting" },
		})).ok, true);
	}
	const waiting = await send(host, RoomEvents.RESUME);
	assert.equal(waiting.roomDetail.status, "waiting");
	assert.equal(await read(host), null);
	for (const socket of [second, third]) assert.equal((await send(socket, RoomEvents.READY, { isReady: true })).ok, true);
	assert.equal((await send(host, CoupGameEvents.START)).ok, true);
	const rematch = await read(host);
	assert.notEqual(rematch.matchId, initial.matchId);
	assert.deepEqual(rematch.seats.map(({ userId }) => userId), ["coup-match-host", "coup-match-second", "coup-match-third"]);
	assert.equal(rematch.turnOwnerId, "coup-match-second");
	assert.equal((await act(host, blocking, { type: "pass" })).code, "STALE_MATCH");
	for (const socket of [third, second]) assert.equal((await send(socket, RoomEvents.LEAVE)).ok, true);
	const won = await read(spectator);
	assert.equal(won.result.reason, "last-survivor");
	assert.equal(won.result.winnerId, "coup-match-host");
	assert.deepEqual(won.result.standings.map(({ placement }) => placement), [1, 2, 3]);
	for (const socket of [spectator, host]) assert.equal((await send(socket, RoomEvents.LEAVE)).ok, true);
});

test(
	"Secret Hitler sockets start, resume and finish a match with seat-specific views",
	{ timeout: 8_000 },
	async (t) => {
		t.mock.method(crypto, "randomInt", (count) =>
			count === 5 ? 2 : count - 1,
		);
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SECRET_HITLER_GAME_ID}`, { auth: { ticket } }));
		const [host, chancellor, ...guests] = await Promise.all(
			["match-host", "match-chancellor", "match-a", "match-b", "match-c"].map(
				open,
			),
		);
		const spectator = await open("match-spectator");
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Match test",
			maxPlayers: 5,
			allowSpectators: true,
			firstPlayerMode: "rotating",
			seatOrder: "random",
		});
		assert.equal(roomDetail.seatOrder, "random");
		assert.equal(roomDetail.spectatorCanSeeRoles, true);
		const roomId = roomDetail.id;
		const send = (socket, event, payload = {}) =>
			request(socket, event, { roomId, ...payload });
		const read = async (socket) =>
			(await send(socket, SecretHitlerGameEvents.REQUEST_STATE)).state;
		assert.equal(
			(await send(spectator, SecretHitlerGameEvents.REQUEST_STATE)).code,
			"NOT_IN_ROOM",
		);
		for (const guest of [chancellor, ...guests])
			assert.equal((await send(guest, RoomEvents.JOIN)).ok, true);
		assert.equal(
			(await send(chancellor, SecretHitlerGameEvents.START)).code,
			"NOT_HOST",
		);
		assert.equal(
			(await send(host, SecretHitlerGameEvents.START)).code,
			"PLAYERS_NOT_READY",
		);
		for (const guest of [chancellor, ...guests])
			assert.equal(
				(await send(guest, RoomEvents.READY, { isReady: true })).ok,
				true,
			);
		const roster = [
			"match-host",
			"match-chancellor",
			"match-a",
			"match-b",
			"match-c",
		];
		assert.deepEqual(
			(await send(host, RoomEvents.RESUME)).roomDetail.players.map(
				({ userId }) => userId,
			),
			roster,
		);
		const firstState = receive(host, SecretHitlerGameEvents.STATE);
		const { matchId } = await send(host, SecretHitlerGameEvents.START);
		const { state: initial } = await firstState;
		assert.equal(initial.matchId, matchId);
		assert.equal(initial.presidentId, "match-host");
		assert.equal(initial.private.decision.type, "nominate");
		assert.equal(initial.revealedRoles, undefined);
		const seats = initial.seats.map(({ userId }) => userId);
		assert.deepEqual(seats, [
			"match-host",
			"match-chancellor",
			"match-c",
			"match-b",
			"match-a",
		]);
		const spectatorJoined = receive(spectator, SecretHitlerGameEvents.STATE);
		assert.equal((await send(spectator, RoomEvents.JOIN)).ok, true);
		const { state: spectatorInitial } = await spectatorJoined;
		assert.equal(spectatorInitial.private, null);
		assert.deepEqual(
			spectatorInitial.seats.map(({ userId }) => userId),
			seats,
		);
		assert.deepEqual(
			spectatorInitial.revealedRoles.map(({ userId }) => userId),
			seats,
		);
		assert.equal(
			spectatorInitial.revealedRoles.filter(({ role }) => role === "hitler")
				.length,
			1,
		);
		assert.deepEqual(
			(await read(spectator)).revealedRoles,
			spectatorInitial.revealedRoles,
		);
		const action = (socket, decisionId, type, details) =>
			send(socket, SecretHitlerGameEvents.ACTION, {
				matchId,
				decisionId,
				action: { type, ...details },
			});
		assert.equal(
			(
				await action(spectator, initial.decisionId, "nominate", {
					targetUserId: "match-a",
				})
			).code,
			"NOT_A_PLAYER",
		);
		assert.equal(
			(
				await action(host, initial.decisionId, "nominate", {
					targetUserId: "match-chancellor",
				})
			).ok,
			true,
		);
		const { decisionId } = await read(chancellor);
		for (const voter of [host, chancellor, ...guests.slice(0, 2)])
			assert.equal(
				(await action(voter, decisionId, "vote", { vote: "ja" })).ok,
				true,
			);
		const sealed = await read(spectator);
		assert.equal(sealed.phase, "election");
		assert.equal(sealed.votedUserIds.length, 4);
		assert.equal(
			sealed.history.some(({ type }) => type === "election"),
			false,
		);

		const reveal = receive(spectator, SecretHitlerGameEvents.STATE);
		const elected = receiveSecretHitlerPhase(host, "president-discard");
		const lastBallotAt = performance.now();
		assert.equal(
			(await action(guests[2], decisionId, "vote", { vote: "nein" })).ok,
			true,
		);
		const { state: revealed } = await reveal;
		assert.equal(
			revealed.history.find(({ type }) => type === "election").ballots.length,
			5,
		);
		assert.equal(revealed.phase, "round-feedback");
		assert.equal(revealed.round, initial.round);
		assert.equal(revealed.private, null);
		assert.equal(revealed.handCount, 0);
		assert.equal((await read(host)).private.decision, null);
		assert.equal(
			(
				await action(host, revealed.decisionId, "discard", {
					policyId: "1-president-0",
				})
			).code,
			"ACTION_UNAVAILABLE",
		);
		const president = await elected;
		assert.ok(
			performance.now() - lastBallotAt >=
				SECRET_HITLER_ROUND_FEEDBACK_MS.election - 40,
		);
		assert.equal(president.private.decision.policies.length, 3);
		assert.equal((await read(chancellor)).private.decision, null);
		const post = (socket, text = "table discussion") =>
			send(socket, ChatEvents.SEND, { text, requestId: randomUUID() });
		assert.equal((await post(host)).ok, true);
		assert.equal((await post(chancellor)).ok, true);
		assert.equal((await post(guests[0])).ok, true);
		assert.equal(
			(await post(spectator, "spectator message")).code,
			"CHAT_READ_ONLY",
		);
		const spectatorChat = await send(spectator, ChatEvents.HISTORY);
		assert.equal(spectatorChat.ok, true);
		assert.ok(
			spectatorChat.entries.some(({ text }) => text === "table discussion"),
		);
		assert.ok(
			spectatorChat.entries.every(({ text }) => text !== "spectator message"),
		);
		const chancellorTurn = receiveSecretHitlerPhase(
			chancellor,
			"chancellor-discard",
		);
		assert.equal(
			(
				await action(host, president.decisionId, "discard", {
					policyId: president.private.decision.policies[0].id,
				})
			).ok,
			true,
		);
		const handoff = await read(chancellor);
		assert.equal(handoff.phase, "round-feedback");
		assert.equal(handoff.handCount, 2);
		assert.equal(handoff.private.decision, null);
		assert.equal(
			handoff.private.history.some(({ type }) => type === "policy-hand"),
			false,
		);
		const beforeDisconnect = await chancellorTurn;
		const disconnect = receive(host, RoomEvents.PLAYER_RECONNECTING);
		chancellor.disconnect();
		await disconnect;
		const resumed = await open("match-chancellor");
		const resumedState = receive(resumed, SecretHitlerGameEvents.STATE);
		assert.equal((await send(resumed, RoomEvents.RESUME)).ok, true);
		assert.deepEqual((await resumedState).state, beforeDisconnect);
		assert.equal((await read(host)).private.decision, null);
		assert.equal((await send(resumed, RoomEvents.LEAVE)).ok, true);
		assert.equal((await read(host)).result.reason, "forfeit");
		assert.equal((await post(spectator)).ok, true);

		assert.equal((await action(host, undefined, "return-to-waiting")).ok, true);
		const partialReturn = (await send(host, RoomEvents.RESUME)).roomDetail;
		assert.equal(partialReturn.status, "finished");
		assert.deepEqual(partialReturn.reviewingUserIds, [
			"match-a",
			"match-b",
			"match-c",
		]);
		for (const player of guests)
			assert.equal(
				(await action(player, undefined, "return-to-waiting")).ok,
				true,
			);
		assert.equal(await read(host), null);
		const { roomDetail: waiting } = await send(host, RoomEvents.RESUME);
		assert.equal(waiting.status, "waiting");
		assert.deepEqual(
			waiting.players.map(({ userId }) => userId),
			roster.filter((id) => id !== "match-chancellor"),
		);
		assert.deepEqual(waiting.reviewingUserIds, []);
		assert.equal(waiting.players.filter(({ isReady }) => isReady).length, 1);
		assert.equal((await post(spectator)).ok, true);
		assert.equal(
			(await action(host, decisionId, "vote", { vote: "ja" })).code,
			"STALE_MATCH",
		);
		assert.equal((await read(spectator)).matchId, matchId);
		assert.equal((await send(host, RoomEvents.LEAVE)).ok, true);
		assert.equal(
			(
				await send(guests[0], RoomEvents.UPDATE, {
					spectatorCanSeeRoles: "false",
				})
			).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(
				await send(guests[0], RoomEvents.UPDATE, {
					spectatorCanSeeRoles: false,
				})
			).ok,
			true,
		);
		assert.equal(
			(await send(guests[0], RoomEvents.RESUME)).roomDetail
				.spectatorCanSeeRoles,
			false,
		);
		const newSeats = await Promise.all(["match-d", "match-e"].map(open));
		for (const guest of newSeats)
			assert.equal((await send(guest, RoomEvents.JOIN)).ok, true);
		for (const guest of [...guests.slice(1), ...newSeats])
			assert.equal(
				(await send(guest, RoomEvents.READY, { isReady: true })).ok,
				true,
			);
		const rematch = await send(guests[0], SecretHitlerGameEvents.START);
		assert.equal(rematch.ok, true);
		const observing = await read(spectator);
		assert.equal(observing.matchId, rematch.matchId);
		assert.deepEqual(
			observing.seats.map(({ userId }) => userId),
			["match-a", "match-b", "match-e", "match-d", "match-c"],
		);
		assert.equal(observing.presidentId, "match-b");
		assert.equal(observing.private, null);
		assert.equal(observing.revealedRoles, undefined);
		assert.equal(observing.canRequestEndEarly, false);
		assert.equal((await read(guests[0])).canRequestEndEarly, true);
	},
);

test(
	"Secret Hitler test bots fill empty seats for two players or a solo host",
	{ timeout: 10_000 },
	async (t) => {
		const oldSetting = process.env.SECRET_HITLER_TEST_BOTS;
		delete process.env.SECRET_HITLER_TEST_BOTS;
		t.after(() => {
			if (oldSetting === undefined) delete process.env.SECRET_HITLER_TEST_BOTS;
			else process.env.SECRET_HITLER_TEST_BOTS = oldSetting;
		});
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SECRET_HITLER_GAME_ID}`, { auth: { ticket } }));
		const [host, guest] = await Promise.all(
			["bots-host", "bots-guest"].map(open),
		);
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Two-person test",
			maxPlayers: 5,
			firstPlayerMode: "rotating",
			allowSpectators: true,
		});
		const roomId = roomDetail.id;
		const send = (socket, event, payload = {}) =>
			request(socket, event, { roomId, ...payload });
		const start = (socket, fillBots) =>
			send(socket, SecretHitlerGameEvents.START, { fillBots });
		const read = async (socket) =>
			(await send(socket, SecretHitlerGameEvents.REQUEST_STATE)).state;
		assert.equal(roomDetail.testBotsEnabled, false);
		assert.equal((await start(host, true)).code, "TEST_BOTS_DISABLED");
		process.env.SECRET_HITLER_TEST_BOTS = "1";
		assert.equal((await send(guest, RoomEvents.JOIN)).ok, true);
		assert.equal((await start(guest, true)).code, "NOT_HOST");
		assert.equal((await start(host, true)).code, "PLAYERS_NOT_READY");
		assert.equal(
			(await send(guest, RoomEvents.READY, { isReady: true })).ok,
			true,
		);
		const lobby = (await send(host, RoomEvents.RESUME)).roomDetail;
		assert.equal(lobby.testBotsEnabled, true);
		assert.equal(lobby.botStartIssue, null);
		assert.equal((await start(host, false)).code, "INVALID_PLAYER_COUNT");
		const { matchId } = await start(host, true);
		assert.ok(matchId);
		const nomination = await read(host);
		const bots = nomination.seats.filter(({ isBot }) => isBot);
		assert.equal(bots.length, 3);
		assert.ok(bots.every((bot) => !("role" in bot)));
		const action = (socket, decisionId, action) =>
			send(socket, SecretHitlerGameEvents.ACTION, {
				matchId,
				decisionId,
				action,
			});
		const governmentElected = receiveSecretHitlerPhase(
			host,
			"president-discard",
		);
		assert.equal(
			(
				await action(host, nomination.decisionId, {
					type: "nominate",
					targetUserId: bots[0].userId,
				})
			).ok,
			true,
		);
		const election = await read(host);
		for (const voter of [host, guest])
			assert.equal(
				(await action(voter, election.decisionId, { type: "vote", vote: "ja" }))
					.ok,
				true,
			);
		const legislation = await governmentElected;
		assert.equal(
			legislation.history.find(({ type }) => type === "election").ballots
				.length,
			5,
		);
		const enacted = receiveSecretHitlerPhase(host, "nomination");
		const policyId = legislation.private.decision.policies[0].id;
		assert.equal(
			(
				await action(host, legislation.decisionId, {
					type: "discard",
					policyId,
				})
			).ok,
			true,
		);
		const nextRound = await enacted;
		assert.equal(nextRound.policies.liberal + nextRound.policies.fascist, 1);
		const voteOffer = receive(guest, RoomEvents.VOTE_STATE);
		assert.equal(
			(await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).ok,
			true,
		);
		const { vote } = await voteOffer;
		assert.equal(
			(await send(guest, RoomEvents.VOTE_CAST, { voteId: vote.id, yes: true }))
				.ok,
			true,
		);
		assert.equal((await read(host)).result.reason, "aborted");
		for (const player of [host, guest])
			assert.equal(
				(await action(player, undefined, { type: "return-to-waiting" })).ok,
				true,
			);
		const waiting = (await send(host, RoomEvents.RESUME)).roomDetail;
		assert.equal(waiting.status, "waiting");
		assert.equal(waiting.players.length, 2);

		assert.equal((await send(guest, RoomEvents.LEAVE)).ok, true);
		const soloLobby = (await send(host, RoomEvents.RESUME)).roomDetail;
		assert.equal(soloLobby.players.length, 1);
		assert.equal(soloLobby.botStartIssue, null);
		assert.equal((await start(host, false)).code, "INVALID_PLAYER_COUNT");
		const soloElection = receiveSecretHitlerPhase(host, "election");
		const solo = await start(host, true);
		assert.equal(solo.ok, true);
		const soloMatch = await soloElection;
		assert.equal(soloMatch.matchId, solo.matchId);
		assert.deepEqual(
			soloMatch.seats.filter(({ isBot }) => !isBot).map(({ userId }) => userId),
			["bots-host"],
		);
		assert.equal(soloMatch.seats.filter(({ isBot }) => isBot).length, 4);
		assert.equal(
			(await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).ok,
			true,
		);
		assert.equal((await read(host)).result.reason, "aborted");
	},
);

test(
	"Secret Hitler pauses for feedback and gives executed seats all roles and read-only chat",
	{ timeout: 30_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const ids = [
			"feedback-a",
			"feedback-b",
			"feedback-c",
			"feedback-d",
			"feedback-e",
		];
		const sockets = new Map(
			await Promise.all(
				ids.map(async (userId) => [
					userId,
					await connect(
						newClient(`/${SECRET_HITLER_GAME_ID}`, {
							auth: { ticket: userId },
						}),
					),
				]),
			),
		);
		const host = sockets.get(ids[0]);
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Executive feedback",
			maxPlayers: 5,
			firstPlayerMode: "rotating",
			allowSpectators: true,
			spectatorCanSeeRoles: false,
		});
		const roomId = roomDetail.id;
		const send = (socket, event, payload = {}) =>
			request(socket, event, { roomId, ...payload });
		const read = async (socket) =>
			(await send(socket, SecretHitlerGameEvents.REQUEST_STATE)).state;
		for (const id of ids.slice(1)) {
			assert.equal((await send(sockets.get(id), RoomEvents.JOIN)).ok, true);
			assert.equal(
				(await send(sockets.get(id), RoomEvents.READY, { isReady: true })).ok,
				true,
			);
		}
		const spectator = await connect(newClient(`/${SECRET_HITLER_GAME_ID}`, {
			auth: { ticket: "feedback-spectator" },
		}));
		assert.equal((await send(spectator, RoomEvents.JOIN)).ok, true);
		const { matchId } = await send(host, SecretHitlerGameEvents.START);
		const act = (socket, decisionId, action) =>
			send(socket, SecretHitlerGameEvents.ACTION, {
				matchId,
				decisionId,
				action,
			});
		const post = (socket, text) =>
			send(socket, ChatEvents.SEND, { text, requestId: randomUUID() });
		const roles = await Promise.all(
			[...sockets].map(async ([id, socket]) => [
				id,
				(await read(socket)).private.role,
			]),
		);
		const hitlerId = roles.find(([, role]) => role === "hitler")[0];

		async function playGovernment(game) {
			const president = sockets.get(game.presidentId);
			const chancellorId = game.eligibleChancellorIds.find(
				(id) => id !== hitlerId,
			);
			const chancellor = sockets.get(chancellorId);
			assert.equal(
				(
					await act(president, game.decisionId, {
						type: "nominate",
						targetUserId: chancellorId,
					})
				).ok,
				true,
			);
			game = await read(host);
			const dealt = receiveSecretHitlerPhase(president, "president-discard");
			for (const socket of sockets.values())
				assert.equal(
					(await act(socket, game.decisionId, { type: "vote", vote: "ja" })).ok,
					true,
				);
			const dealing = await dealt;
			const hand = dealing.private.decision.policies;
			const discard = hand.find(({ party }) => party === "liberal") ?? hand[0];
			const handedOff = receiveSecretHitlerPhase(
				chancellor,
				"chancellor-discard",
			);
			assert.equal(
				(
					await act(president, dealing.decisionId, {
						type: "discard",
						policyId: discard.id,
					})
				).ok,
				true,
			);
			const enacting = await handedOff;
			const options = enacting.private.decision.policies;
			const enact =
				options.find(({ party }) => party === "fascist") ?? options[0];
			const nextPhase = receiveSecretHitlerPhase(
				host,
				"nomination",
				"executive-action",
			);
			assert.equal(
				(
					await act(chancellor, enacting.decisionId, {
						type: "enact",
						policyId: enact.id,
					})
				).ok,
				true,
			);
			const enacted = await read(president);
			assert.equal(enacted.phase, "round-feedback");
			assert.equal(enacted.round, game.round);
			assert.equal(enacted.private.decision, null);
			assert.equal(
				enacted.policies[enact.party],
				game.policies[enact.party] + 1,
			);
			return nextPhase;
		}

		let game = await read(host);
		for (let session = 0; session < 5 && game.phase === "nomination"; session++)
			game = await playGovernment(game);

		assert.equal(game.power, "policy-peek");
		const president = sockets.get(game.presidentId);
		const resumed = receiveSecretHitlerPhase(host, "nomination");
		const submittedAt = performance.now();
		assert.equal(
			(await act(president, game.decisionId, { type: "use-power" })).ok,
			true,
		);
		const feedback = await read(president);
		assert.equal(feedback.phase, "executive-feedback");
		assert.equal(feedback.round, game.round);
		assert.equal(feedback.private.decision, null);
		assert.equal(
			(await act(president, feedback.decisionId, { type: "use-power" })).code,
			"ACTION_UNAVAILABLE",
		);
		assert.equal(
			(await send(host, RoomEvents.VOTE_START, { kind: "end-early" })).code,
			"UNAVAILABLE",
		);
		assert.equal((await send(host, RoomEvents.RESUME)).ok, true);
		assert.equal((await read(host)).phase, "executive-feedback");
		const next = await resumed;
		assert.ok(
			performance.now() - submittedAt >=
				SECRET_HITLER_EXECUTIVE_FEEDBACK_MS["policy-peek"] - 40,
		);
		assert.equal(next.round, game.round + 1);
		assert.equal(
			(await read(sockets.get(next.presidentId))).private.decision.type,
			"nominate",
		);

		game = next;
		for (let session = 0; session < 4 && game.phase === "nomination"; session++)
			game = await playGovernment(game);
		assert.equal(game.power, "execution");
		const executioner = sockets.get(game.presidentId);
		const targetId = ids.find(
			(id) => id !== game.presidentId && id !== hitlerId,
		);
		const target = sockets.get(targetId);
		assert.equal((await read(target)).revealedRoles, undefined);
		assert.equal((await post(target, "before execution")).ok, true);
		const afterExecution = receiveSecretHitlerPhase(executioner, "nomination");
		const eliminatedState = receiveSecretHitlerPhase(target, "executive-feedback");
		assert.equal(
			(
				await act(executioner, game.decisionId, {
					type: "use-power",
					targetUserId: targetId,
				})
			).ok,
			true,
		);
		assert.equal(
			(await post(target, "blocked after execution")).code,
			"CHAT_READ_ONLY",
		);
		const revealedRoles = roles.map(([userId, role]) => ({ userId, role }));
		const eliminated = await eliminatedState;
		assert.deepEqual(eliminated.revealedRoles, revealedRoles);
		assert.equal(eliminated.private.decision, null);
		assert.equal((await read(executioner)).revealedRoles, undefined);
		assert.equal((await read(spectator)).revealedRoles, undefined);
		assert.equal((await send(target, RoomEvents.RESUME)).ok, true);
		assert.deepEqual((await read(target)).revealedRoles, revealedRoles);
		assert.equal((await post(executioner, "discussion continues")).ok, true);
		await afterExecution;
		assert.equal((await post(target, "still blocked")).code, "CHAT_READ_ONLY");
		const targetChat = await send(target, ChatEvents.HISTORY);
		const lastMessages = targetChat.entries
			.filter(({ kind }) => kind === "message")
			.slice(-2);
		assert.deepEqual(
			lastMessages.map(({ text }) => text),
			["before execution", "discussion continues"],
		);
		assert.equal((await send(executioner, RoomEvents.LEAVE)).ok, true);
		assert.equal((await read(target)).result.reason, "forfeit");
		assert.equal((await post(target, "back in chat")).ok, true);
	},
);

test(
	"Secret Hitler rooms enforce the seat cap and share private room controls",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SECRET_HITLER_GAME_ID}`, { auth: { ticket } }));
		const [host, guest] = await Promise.all(
			["secret-hitler-host", "secret-hitler-guest"].map(open),
		);
		const create = (maxPlayers) =>
			request(host, RoomEvents.CREATE, {
				name: "Evening room",
				maxPlayers,
				isPublic: false,
				password: "test-room",
				allowSpectators: true,
			});
		assert.equal((await create(4)).code, "INVALID_PAYLOAD");
		assert.equal((await create(11)).code, "INVALID_PAYLOAD");
		const { ok, roomDetail } = await create(10);
		assert.equal(ok, true);
		const { id: roomId, maxPlayers, isPrivate, firstPlayerMode } = roomDetail;
		assert.equal(maxPlayers, 10);
		assert.equal(isPrivate, true);
		assert.equal(firstPlayerMode, "randomized");
		assert.equal("password" in roomDetail, false);

		const listed = receive(guest, LobbyEvents.ROOMS);
		guest.emit(LobbyEvents.GET_ROOMS);
		assert.equal((await listed).find(({ id }) => id === roomId).maxPlayers, 10);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId })).code,
			"WRONG_PASSWORD",
		);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId, password: "test-room" }))
				.ok,
			true,
		);
		assert.equal(
			(await request(guest, RoomEvents.UPDATE, { roomId, maxPlayers: 5 })).code,
			"NOT_HOST",
		);
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					firstPlayerMode: "loser-first",
				})
			).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					maxPlayers: 5,
					firstPlayerMode: "rotating",
				})
			).ok,
			true,
		);
		assert.equal(
			(await request(guest, RoomEvents.SET_ROLE, { roomId, role: "spectator" }))
				.ok,
			true,
		);
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					allowSpectators: false,
				})
			).code,
			"CONFIRM_REMOVE_SPECTATORS",
		);

		const removed = receive(guest, RoomEvents.SPECTATING_DISABLED);
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					allowSpectators: false,
					confirmRemoveSpectators: true,
				})
			).ok,
			true,
		);
		assert.equal((await removed).roomId, roomId);
		const result = await request(host, RoomEvents.RESUME, { roomId });
		assert.equal(result.roomDetail.maxPlayers, 5);
		assert.equal(result.roomDetail.firstPlayerMode, "rotating");
		assert.equal(result.roomDetail.allowSpectators, false);
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Secret Hitler keeps explicit room readiness on reconnect and ignores repeated requests",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SECRET_HITLER_GAME_ID}`, { auth: { ticket } }));
		const [host, guest, outsider] = await Promise.all(
			["ready-host", "ready-guest", "ready-outsider"].map(open),
		);
		const created = await request(host, RoomEvents.CREATE, {
			name: "Readiness test",
			maxPlayers: 5,
			allowSpectators: true,
		});
		const roomId = created.roomDetail.id;
		assert.equal((await request(guest, RoomEvents.JOIN, { roomId })).ok, true);
		assert.equal(
			(await request(outsider, RoomEvents.RESUME, { roomId })).ok,
			false,
		);

		assert.equal(
			(
				await request(guest, RoomEvents.READY, {
					roomId: randomUUID(),
					isReady: true,
				})
			).code,
			"NOT_IN_ROOM",
		);
		assert.equal(
			(await request(guest, RoomEvents.READY, { roomId, isReady: "true" }))
				.code,
			"INVALID_PAYLOAD",
		);
		const ready = receive(host, RoomEvents.UPDATED);
		assert.equal(
			(await request(guest, RoomEvents.READY, { roomId, isReady: true })).ok,
			true,
		);
		assert.equal(
			(await ready).roomDetail.players.find(
				({ userId }) => userId === "ready-guest",
			)?.isReady,
			true,
		);
		assert.equal(
			(await request(guest, RoomEvents.READY, { roomId, isReady: true })).ok,
			true,
		);

		const disconnected = receive(host, RoomEvents.PLAYER_RECONNECTING);
		guest.disconnect();
		await disconnected;
		const resumed = await open("ready-guest");
		const { roomDetail } = await request(resumed, RoomEvents.RESUME, {
			roomId,
		});
		assert.equal(
			roomDetail.players.find(({ userId }) => userId === "ready-guest")
				?.isReady,
			true,
		);
		const history = await request(resumed, ChatEvents.HISTORY, { roomId });
		assert.equal(
			history.entries.filter((entry) => entry.kind === "ready").length,
			1,
		);

		assert.equal(
			(
				await request(resumed, RoomEvents.SET_ROLE, {
					roomId,
					role: "spectator",
				})
			).ok,
			true,
		);
		assert.equal(
			(await request(resumed, RoomEvents.READY, { roomId, isReady: true }))
				.code,
			"PLAYER_NOT_FOUND",
		);
		await request(resumed, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Secret Hitler derives start readiness from seated players and refreshes it on reconnect",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SECRET_HITLER_GAME_ID}`, { auth: { ticket } }));
		const [host, ...guests] = await Promise.all(
			[
				"start-check-host",
				"start-check-a",
				"start-check-b",
				"start-check-c",
				"start-check-d",
			].map(open),
		);
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Start check",
			maxPlayers: 10,
			allowSpectators: true,
		});
		const roomId = roomDetail.id;
		const readRoom = async (socket) =>
			(await request(socket, RoomEvents.RESUME, { roomId })).roomDetail;
		assert.equal(roomDetail.startIssue, "INVALID_PLAYER_COUNT");

		for (const guest of guests)
			assert.equal(
				(await request(guest, RoomEvents.JOIN, { roomId })).ok,
				true,
			);
		assert.equal((await readRoom(host)).startIssue, "PLAYERS_NOT_READY");
		for (const guest of guests)
			assert.equal(
				(await request(guest, RoomEvents.READY, { roomId, isReady: true })).ok,
				true,
			);
		assert.equal((await readRoom(host)).startIssue, null);

		assert.equal(
			(await request(host, RoomEvents.SET_ROLE, { roomId, role: "spectator" }))
				.ok,
			true,
		);
		assert.equal((await readRoom(host)).startIssue, "HOST_NOT_SEATED");
		assert.equal(
			(await request(host, RoomEvents.SET_ROLE, { roomId, role: "player" })).ok,
			true,
		);
		assert.equal((await readRoom(host)).startIssue, null);

		const disconnect = receive(host, RoomEvents.PLAYER_RECONNECTING);
		guests[0].disconnect();
		assert.equal(
			(await disconnect).roomDetail.startIssue,
			"PLAYERS_DISCONNECTED",
		);
		const replacement = await open("start-check-a");
		const reconnected = receive(host, RoomEvents.UPDATED);
		assert.equal((await readRoom(replacement)).startIssue, null);
		assert.equal((await reconnected).roomDetail.startIssue, null);

		for (const socket of [replacement, ...guests.slice(1), host]) {
			await request(socket, RoomEvents.LEAVE, { roomId });
		}
	},
);

test(
	"room ownership transfers only from the current host to another room member",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SPLENDOR_GAME_ID}`, { auth: { ticket } }));
		const [host, guest, outsider] = await Promise.all(
			["transfer-host", "transfer-guest", "transfer-outsider"].map(open),
		);
		const created = await request(host, RoomEvents.CREATE, {
			name: "Transfer room",
			allowSpectators: true,
		});
		const { id: roomId } = created.roomDetail;
		assert.equal((await request(guest, RoomEvents.JOIN, { roomId })).ok, true);

		const transfer = (socket, targetUserId) =>
			request(socket, RoomEvents.TRANSFER_HOST, { roomId, targetUserId });
		assert.equal((await transfer(guest, "transfer-guest")).code, "NOT_HOST");
		assert.equal(
			(await transfer(host, "transfer-outsider")).code,
			"TARGET_UNAVAILABLE",
		);
		assert.equal(
			(await transfer(host, "transfer-host")).code,
			"TARGET_UNAVAILABLE",
		);

		const updated = receive(guest, RoomEvents.UPDATED);
		const listed = receive(outsider, LobbyEvents.ROOM_UPDATED);
		assert.equal((await transfer(host, "transfer-guest")).ok, true);
		const { roomDetail } = await updated;
		assert.equal(roomDetail.hostUserId, "transfer-guest");
		assert.equal(roomDetail.hostUsername, "transfer-guest");
		assert.deepEqual(
			roomDetail.players.map(({ userId, isReady }) => [userId, isReady]),
			[
				["transfer-host", false],
				["transfer-guest", true],
			],
		);
		assert.equal((await listed).hostUserId, "transfer-guest");
		assert.equal((await transfer(host, "transfer-host")).code, "NOT_HOST");

		const updatedSettings = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.UPDATE, { roomId, name: "Renamed by new host" });
		assert.equal(
			(await updatedSettings).roomDetail.name,
			"Renamed by new host",
		);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"room invites admit members without a password and stay out of public room data",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient, origin } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${VALE_GAME_ID}`, { auth: { ticket } }));
		const [host, guest, otherHost] = await Promise.all(
			["invite-host", "invite-guest", "invite-other-host"].map(open),
		);
		const settings = { isPrivate: true, password: "private password" };
		const listed = receive(guest, LobbyEvents.ROOM_ADDED);
		const created = await request(host, RoomEvents.CREATE, {
			...settings,
			name: "Private room",
		});
		assert.equal(created.ok, true);
		const { id: roomId, inviteToken } = created.roomDetail;
		assert.equal(typeof inviteToken, "string");
		assert.notEqual(inviteToken, roomId);
		assert.equal("inviteToken" in (await listed), false);
		const previewUrl = `${origin}/api/rooms/${VALE_GAME_ID}/${roomId}/preview`;
		const preview = await fetch(previewUrl);
		assert.equal(preview.status, 200);
		assert.equal(preview.headers.get("cache-control"), "no-store");
		assert.deepEqual(await preview.json(), { name: "Private room" });

		const other = await request(otherHost, RoomEvents.CREATE, {
			...settings,
			name: "Other private room",
		});
		assert.notEqual(other.roomDetail.inviteToken, inviteToken);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId })).code,
			"WRONG_PASSWORD",
		);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId, inviteToken: roomId }))
				.code,
			"INVALID_INVITE",
		);
		assert.equal(
			(
				await request(guest, RoomEvents.JOIN, {
					roomId: other.roomDetail.id,
					inviteToken,
				})
			).code,
			"INVALID_INVITE",
		);

		const joined = await request(guest, RoomEvents.JOIN, {
			roomId,
			inviteToken,
		});
		assert.equal(joined.ok, true);
		assert.equal(joined.roomDetail.inviteToken, inviteToken);
		assert.equal(joined.roomDetail.players[1].userId, "invite-guest");
		const invalidSwitch = await request(guest, RoomEvents.JOIN, {
			roomId: other.roomDetail.id,
			inviteToken,
		});
		assert.equal(invalidSwitch.code, "INVALID_INVITE");
		assert.equal((await request(guest, RoomEvents.LEAVE, { roomId })).ok, true);
		assert.equal((await request(host, RoomEvents.LEAVE, { roomId })).ok, true);
		assert.equal((await fetch(previewUrl)).status, 404);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId, inviteToken })).code,
			"INVALID_INVITE",
		);
		assert.equal(
			(
				await request(otherHost, RoomEvents.LEAVE, {
					roomId: other.roomDetail.id,
				})
			).ok,
			true,
		);
	},
);

test(
	"active user updates count players and spectators across all room statuses",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket, gameId = VALE_GAME_ID) =>
			connect(newClient(`/${gameId}`, { auth: { ticket } }));
		const [catalog, waitingHost, playingHost, finishedHost, spectator] =
			await Promise.all(
				[
					"catalog",
					"waiting-host",
					"playing-host",
					"finished-host",
					"spectator",
				].map((name) => open(`activity-${name}`)),
			);
		const otherGame = await open("activity-catalog", SPLENDOR_GAME_ID);

		async function subscribe(socket) {
			const count = receive(socket, LobbyEvents.ACTIVE_USERS);
			socket.emit(LobbyEvents.ACTIVE_USERS, true);
			return count;
		}

		async function createRoom(socket, status, expectedCount) {
			const count = receive(catalog, LobbyEvents.ACTIVE_USERS);
			const created = await request(socket, RoomEvents.CREATE, {
				name: status,
				allowSpectators: true,
			});
			assert.equal(created.ok, true);
			const roomId = created.roomDetail.id;
			getRoom(roomId).status = status;
			assert.equal(await count, expectedCount);
			return roomId;
		}

		assert.equal(await subscribe(catalog), 0);
		const waiting = await createRoom(waitingHost, "waiting", 1);
		const playing = await createRoom(playingHost, "in-progress", 2);
		const finished = await createRoom(finishedHost, "finished", 3);

		const joined = receive(catalog, LobbyEvents.ACTIVE_USERS);
		const result = await request(spectator, RoomEvents.JOIN, {
			roomId: playing,
		});
		assert.equal(result.roomDetail.spectators[0].userId, "activity-spectator");
		assert.equal(await joined, 4);
		assert.equal(await subscribe(catalog), 4);
		assert.equal(await subscribe(otherGame), 0);

		let expectedCount = 4;
		for (const [socket, roomId] of [
			[spectator, playing],
			[waitingHost, waiting],
			[playingHost, playing],
			[finishedHost, finished],
		]) {
			const count = receive(catalog, LobbyEvents.ACTIVE_USERS);
			assert.equal(
				(await request(socket, RoomEvents.LEAVE, { roomId })).ok,
				true,
			);
			assert.equal(await count, --expectedCount);
		}
	},
);

test(
	"Codenames lists, joins, and updates live rooms with its own settings",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${CODENAMES_GAME_ID}`, { auth: { ticket } }));
		const host = await open("codenames-host");
		const guest = await open("codenames-guest");
		const settings = {
			name: "Codenames room",
			maxPlayers: 7,
			firstPlayerMode: "blue-first",
		};
		assert.equal(
			(await request(host, RoomEvents.CREATE, { ...settings, maxPlayers: 3 }))
				.code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(
				await request(host, RoomEvents.CREATE, {
					...settings,
					firstPlayerMode: "rotating",
				})
			).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(await request(host, RoomEvents.CREATE, { ...settings, pace: "fast" }))
				.code,
			"INVALID_PAYLOAD",
		);

		const listed = receive(guest, LobbyEvents.ROOM_ADDED);
		const created = await request(host, RoomEvents.CREATE, {
			...settings,
			isPublic: false,
			password: "private room",
		});
		assert.equal(created.ok, true);
		assert.equal(created.roomDetail.spectatorCanSeeRoles, true);
		const { id: roomId } = created.roomDetail;
		const info = await listed;
		assert.equal(info.maxPlayers, 7);
		assert.equal(info.firstPlayerMode, "blue-first");
		assert.equal(info.wordLanguage, "en");
		assert.equal("password" in info, false);
		assert.equal(info.pace, "chill");

		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId, password: "wrong" }))
				.code,
			"WRONG_PASSWORD",
		);
		const joined = await request(guest, RoomEvents.JOIN, {
			roomId,
			password: "private room",
		});
		assert.equal(joined.roomDetail.players.length, 2);
		assert.equal(
			(await request(guest, RoomEvents.UPDATE, { roomId, maxPlayers: 8 })).code,
			"NOT_HOST",
		);

		const updated = receive(guest, RoomEvents.UPDATED);
		assert.equal(
			(await request(host, RoomEvents.UPDATE, { roomId, wordLanguage: "fr" }))
				.code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(await request(host, RoomEvents.UPDATE, { roomId, spectatorCanSeeRoles: "false" })).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					maxPlayers: 8,
					firstPlayerMode: "red-first",
					wordLanguage: "ko",
					pace: "timed",
					spectatorCanSeeRoles: false,
				})
			).ok,
			true,
		);
		const { roomDetail } = await updated;
		assert.equal(roomDetail.maxPlayers, 8);
		assert.equal(roomDetail.firstPlayerMode, "red-first");
		assert.equal(roomDetail.wordLanguage, "ko");
		assert.equal(roomDetail.pace, "timed");
		assert.equal(roomDetail.spectatorCanSeeRoles, false);
		assert.equal(
			(await request(host, RoomEvents.UPDATE, { roomId, name: "Renamed room" }))
				.ok,
			true,
		);
		const resumed = await request(guest, RoomEvents.RESUME, { roomId });
		assert.equal(resumed.roomDetail.wordLanguage, "ko");
		assert.equal(resumed.roomDetail.spectatorCanSeeRoles, false);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Codenames waiting room preserves team choices on resume and checks both teams before starting",
	{ timeout: 8_000 },
	async (t) => {
		const results = [];
		const { newClient } = await startServer(t, {
			saveMatch: (match) => results.push(match),
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (name) =>
			connect(newClient(`/${CODENAMES_GAME_ID}`, { auth: { ticket: name } }));
		const [host, red, blue, guest, extra] = await Promise.all(
			["team-host", "team-red", "team-blue", "team-guest", "team-extra"].map(
				open,
			),
		);
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Teams",
			maxPlayers: 5,
			allowSpectators: true,
			spectatorCanSeeRoles: false,
		});
		const roomId = roomDetail.id;
		const action = (socket, action, data) =>
			request(socket, CODENAMES_WAITING_EVENT, { roomId, action, ...data });
		const join = (socket) => request(socket, RoomEvents.JOIN, { roomId });
		const role = (socket, role) =>
			request(socket, RoomEvents.SET_ROLE, { roomId, role });
		const snapshot = async () =>
			(await request(host, RoomEvents.RESUME, { roomId })).roomDetail;

		assert.equal(roomDetail.players[0].team, null);
		assert.equal(roomDetail.players[0].isReady, false);
		for (const socket of [red, blue, guest, extra])
			assert.equal((await join(socket)).ok, true);
		assert.equal(
			(await action(red, "ready", { isReady: true })).code,
			"INVALID_PAYLOAD",
		);
		assert.equal((await action(host, "start")).code, "TEAMS_UNASSIGNED");
		assert.equal((await action(red, "start")).code, "NOT_HOST");
		assert.equal((await action(host, "team", { team: "random" })).ok, true);
		assert.ok(
			["red", "blue"].includes(
				(await snapshot()).players.find(({ userId }) => userId === "team-host")
					.team,
			),
		);
		assert.equal((await action(host, "team", { team: null })).ok, true);

		for (const socket of [host, red, extra])
			assert.equal((await action(socket, "team", { team: "red" })).ok, true);
		assert.equal(
			(await action(guest, "team", { team: "red" })).code,
			"TEAM_FULL",
		);
		assert.equal((await action(guest, "team", { team: "random" })).ok, true);
		assert.equal(
			(await snapshot()).players.find(({ userId }) => userId === "team-guest")
				.team,
			"blue",
		);
		assert.equal(
			(await action(guest, "team", { team: "random" })).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(await action(extra, "volunteer", { wantsSpymaster: true })).ok,
			true,
		);
		assert.equal((await action(extra, "ready", { isReady: true })).ok, true);
		assert.equal((await action(extra, "team", { team: "blue" })).ok, true);
		assert.deepEqual(
			(await snapshot()).players
				.filter(({ userId }) => userId === "team-extra")
				.map(({ team, wantsSpymaster, isReady }) => ({
					team,
					wantsSpymaster,
					isReady,
				})),
			[{ team: "blue", wantsSpymaster: false, isReady: false }],
		);

		assert.equal(
			(await action(extra, "volunteer", { wantsSpymaster: true })).ok,
			true,
		);
		assert.equal((await role(extra, "spectator")).ok, true);
		assert.equal(
			(await action(extra, "team", { team: "blue" })).code,
			"NOT_A_PLAYER",
		);
		assert.equal((await role(extra, "player")).ok, true);
		assert.equal(
			(await snapshot()).players.find(({ userId }) => userId === "team-extra")
				.team,
			null,
		);
		assert.equal((await role(extra, "spectator")).ok, true);

		for (const socket of [blue, guest])
			assert.equal((await action(socket, "team", { team: "blue" })).ok, true);
		assert.equal((await action(host, "start")).code, "PLAYERS_NOT_READY");
		assert.equal(
			(await action(guest, "volunteer", { wantsSpymaster: true })).ok,
			true,
		);
		for (const socket of [red, blue, guest])
			assert.equal((await action(socket, "ready", { isReady: true })).ok, true);
		assert.equal(
			(await snapshot()).players.find(({ userId }) => userId === "team-host")
				.isReady,
			false,
		);

		const reconnecting = receive(host, RoomEvents.PLAYER_RECONNECTING);
		guest.disconnect();
		await reconnecting;
		assert.equal((await action(host, "start")).code, "PLAYERS_NOT_READY");
		const replacement = await open("team-guest");
		const resumed = await request(replacement, RoomEvents.RESUME, { roomId });
		const member = resumed.roomDetail.players.find(
			({ userId }) => userId === "team-guest",
		);
		assert.equal(member.team, "blue");
		assert.equal(member.wantsSpymaster, true);
		assert.equal(member.isReady, true);

		const started = receive(extra, CODENAMES_STARTED_EVENT);
		assert.equal((await action(host, "start")).ok, true);
		assert.deepEqual(await started, { roomId });
		assert.equal((await snapshot()).status, "in-progress");
		const read = async (socket) =>
			(await request(socket, CodenamesGameEvents.REQUEST_STATE, { roomId }))
				.state;
		const observer = await read(extra);
		assert.equal(observer.automatedTeam, null);
		assert.equal(observer.tiles.length, 25);
		assert.equal(
			observer.tiles.some((tile) => "identity" in tile),
			false,
		);
		assert.equal(
			(await request(extra, ChatEvents.SEND, { roomId, text: "Blocked", requestId: "blocked" })).code,
			"CHAT_READ_ONLY",
		);
		const sockets = {
			"team-host": host,
			"team-red": red,
			"team-blue": blue,
			"team-guest": replacement,
		};
		const active = observer.players.filter(
			({ team }) => team === observer.currentTeam,
		);
		const spymaster =
			sockets[active.find(({ role }) => role === "spymaster").userId];
		const operative =
			sockets[active.find(({ role }) => role === "operative").userId];
		const key = await read(spymaster);
		const assassin = key.tiles.find(({ identity }) => identity === "assassin");
		async function play(socket, action) {
			return request(socket, CodenamesGameEvents.ACTION, {
				roomId,
				matchId: key.matchId,
				action,
			});
		}
		assert.equal(
			(
				await play(spymaster, {
					type: "clue",
					word: "Ocean",
					number: 1,
					turnNumber: 1,
				})
			).ok,
			true,
		);
		const { roundId } = await read(operative);
		assert.equal(
			(
				await play(operative, {
					type: "select",
					roundId,
					choice: { type: "tile", tileId: assassin.id },
				})
			).ok,
			true,
		);
		const suspense = receiveCodenamesPhase(extra, "resolving");
		const lastReveal = receiveCodenamesPhase(extra, "revealing");
		const finished = receiveCodenamesPhase(extra, "game-over");
		assert.equal(
			(await play(operative, { type: "confirm", roundId })).ok,
			true,
		);
		const pending = await suspense;
		assert.equal(pending.pendingTileId, assassin.id);
		assert.equal(
			pending.tiles.find(({ id }) => id === assassin.id).identity,
			undefined,
		);
		const revealed = await lastReveal;
		assert.equal(revealed.terminalReveal, true);
		assert.equal(revealed.winner, null);
		assert.equal(
			revealed.tiles.find(({ id }) => id === assassin.id).identity,
			"assassin",
		);
		assert.equal(revealed.tiles.filter((tile) => "identity" in tile).length, 1);
		assert.equal(results.length, 0);
		const ended = await finished;
		assert.equal(ended.phase, "game-over");
		assert.equal(ended.endReason, "assassin");
		assert.equal(
			ended.tiles.every((tile) => "identity" in tile),
			true,
		);
		assert.equal(ended.tiles.filter(({ revealed }) => revealed).length, 1);
		assert.equal(results.length, 1);
		assert.equal(results[0].players.filter(({ rank }) => rank === 1).length, 2);
		assert.equal(results[0].players.length, 4);
		assert.equal(
			(await play(replacement, { type: "return-to-waiting" })).ok,
			true,
		);
		const partial = await snapshot();
		assert.equal(partial.status, "finished");
		assert.equal(await read(replacement), null);
		assert.equal((await read(host)).phase, "game-over");
		const returned = partial.players.find(
			({ userId }) => userId === "team-guest",
		);
		assert.equal(returned.team, "blue");
		assert.equal(returned.isReady, false);
		assert.equal(returned.wantsSpymaster, false);
		assert.deepEqual(
			new Set(partial.reviewingUserIds),
			new Set(["team-host", "team-red", "team-blue", "team-extra"]),
		);
		assert.equal((await action(host, "start")).code, "WAITING_FOR_RETURNS");
		assert.equal((await action(replacement, "team", { team: "red" })).ok, true);
		assert.equal((await play(blue, { type: "return-to-waiting" })).ok, true);
		assert.equal(
			(await action(blue, "team", { team: "red" })).code,
			"TEAM_FULL",
		);
		assert.equal(
			(await action(replacement, "team", { team: "blue" })).ok,
			true,
		);
		for (const socket of [host, red]) {
			assert.equal(
				(await play(socket, { type: "return-to-waiting" })).ok,
				true,
			);
		}
		const reset = await snapshot();
		assert.equal(reset.status, "waiting");
		assert.deepEqual(
			reset.players.map(({ userId, team }) => [userId, team]),
			[
				["team-host", "red"],
				["team-red", "red"],
				["team-blue", "blue"],
				["team-guest", "blue"],
			],
		);
		assert.deepEqual(reset.reviewingUserIds, ["team-extra"]);
		assert.equal(
			reset.players.some(({ wantsSpymaster }) => wantsSpymaster),
			false,
		);
		assert.equal(
			reset.players.some(({ isReady }) => isReady),
			false,
		);
		assert.equal((await read(extra)).phase, "game-over");
		assert.equal((await play(extra, { type: "return-to-waiting" })).ok, true);
		assert.equal(await read(extra), null);

		assert.equal(
			(await request(host, RoomEvents.UPDATE, { roomId, maxPlayers: 8 })).ok,
			true,
		);
		const [sixth, seventh, eighth, ninth] = await Promise.all(
			["sixth", "seventh", "eighth", "ninth"].map(open),
		);
		assert.equal((await role(extra, "player")).ok, true);
		for (const socket of [sixth, seventh, eighth])
			assert.equal((await join(socket)).ok, true);
		for (const [socket, team] of [
			[extra, "red"],
			[sixth, "red"],
			[seventh, "blue"],
			[eighth, "blue"],
		]) {
			assert.equal((await action(socket, "team", { team })).ok, true);
		}
		const fullRoom = (await join(ninth)).roomDetail;
		assert.equal(fullRoom.currentPlayers, 8);
		assert.equal(
			fullRoom.players.filter(({ team }) => team === null).length,
			0,
		);
		assert.equal(
			fullRoom.spectators.some(({ userId }) => userId === "ninth"),
			true,
		);
		assert.equal((await role(ninth, "player")).code, "ROOM_FULL");
		await request(ninth, RoomEvents.LEAVE, { roomId });
		assert.equal(
			(
				await request(host, RoomEvents.UPDATE, {
					roomId,
					allowSpectators: false,
				})
			).ok,
			true,
		);
		assert.equal((await join(ninth)).code, "ROOM_FULL");
		for (const socket of [
			extra,
			replacement,
			blue,
			red,
			sixth,
			seventh,
			eighth,
			host,
		]) {
			await request(socket, RoomEvents.LEAVE, { roomId });
		}
	},
);

test(
	"Codenames shares the key with spectators by default and enforces active chat permissions",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${CODENAMES_GAME_ID}`, { auth: { ticket } }));
		const [redSpy, redOperative, blueSpy, blueOperative, spectator] =
			await Promise.all(
				[
					"chat-red-spy",
					"chat-red-op",
					"chat-blue-spy",
					"chat-blue-op",
					"chat-spectator",
				].map(open),
			);
		const {
			roomDetail: { id: roomId },
		} = await request(redSpy, RoomEvents.CREATE, {
			name: "Spymaster chat",
			maxPlayers: 4,
			allowSpectators: true,
		});
		const waiting = (socket, action, details) =>
			request(socket, CODENAMES_WAITING_EVENT, { roomId, action, ...details });
		const general = (socket, text) =>
			request(socket, ChatEvents.SEND, { roomId, text, requestId: text });
		for (const socket of [redOperative, blueSpy, blueOperative, spectator]) {
			assert.equal(
				(await request(socket, RoomEvents.JOIN, { roomId })).ok,
				true,
			);
		}
		for (const [socket, team] of [
			[redSpy, "red"],
			[redOperative, "red"],
			[blueSpy, "blue"],
			[blueOperative, "blue"],
		]) {
			assert.equal((await waiting(socket, "team", { team })).ok, true);
			if (socket === redSpy || socket === blueSpy) {
				assert.equal(
					(await waiting(socket, "volunteer", { wantsSpymaster: true })).ok,
					true,
				);
			}
			if (socket !== redSpy)
				assert.equal(
					(await waiting(socket, "ready", { isReady: true })).ok,
					true,
				);
		}

		assert.equal((await general(redSpy, "Before the match")).ok, true);
		assert.equal((await general(spectator, "Spectator before the match")).ok, true);
		const spectatorState = receiveCodenamesPhase(spectator, "clue-giving");
		assert.equal((await waiting(redSpy, "start")).ok, true);
		const read = async (socket) =>
			(await request(socket, CodenamesGameEvents.REQUEST_STATE, { roomId })).state;
		const { matchId, tiles } = await read(redSpy);
		assert.equal(tiles.length, 25);
		assert.ok(tiles.every(({ identity }) => identity));
		assert.deepEqual((await spectatorState).tiles, tiles);
		assert.deepEqual((await read(spectator)).tiles, tiles);
		assert.ok((await read(redOperative)).tiles.every((tile) => !("identity" in tile)));
		const privateHistory = (socket, id = matchId) =>
			request(socket, CodenamesSpymasterChatEvents.HISTORY, {
				roomId,
				matchId: id,
			});
		const privateSend = (socket, text) =>
			request(socket, CodenamesSpymasterChatEvents.SEND, {
				roomId,
				matchId,
				text,
				requestId: text,
			});
		const unprivileged = [redOperative, blueOperative, spectator];
		const leaked = [];
		for (const socket of unprivileged)
			socket.on(CodenamesSpymasterChatEvents.ENTRY, (entry) =>
				leaked.push(entry),
			);

		for (const socket of [redSpy, blueSpy, spectator])
			assert.equal((await general(socket, "Blocked")).code, "CHAT_READ_ONLY");
		const publicEntry = receive(redSpy, ChatEvents.ENTRY);
		assert.equal((await general(redOperative, "Public message")).ok, true);
		assert.equal((await publicEntry).entry.text, "Public message");
		assert.equal(
			(await request(redSpy, ChatEvents.HISTORY, { roomId })).entries.at(-1)
				.text,
			"Public message",
		);

		const redEntry = receive(blueSpy, CodenamesSpymasterChatEvents.ENTRY);
		assert.equal((await privateSend(redSpy, "Red private message")).ok, true);
		assert.equal((await redEntry).entry.team, "red");
		const blueEntry = receive(redSpy, CodenamesSpymasterChatEvents.ENTRY);
		assert.equal((await privateSend(blueSpy, "Blue private message")).ok, true);
		assert.equal((await blueEntry).entry.team, "blue");
		assert.equal((await privateSend(blueSpy, "Blue private message")).ok, true);
		assert.deepEqual(
			(await privateHistory(blueSpy)).entries.map(({ team, text }) => [
				team,
				text,
			]),
			[
				["red", "Red private message"],
				["blue", "Blue private message"],
			],
		);
		assert.equal(
			(await privateHistory(redSpy, "stale-match")).code,
			"CHAT_UNAVAILABLE",
		);

		for (const socket of unprivileged) {
			assert.equal((await privateHistory(socket)).code, "CHAT_UNAVAILABLE");
			assert.equal(
				(await privateSend(socket, "Rejected")).code,
				"CHAT_UNAVAILABLE",
			);
			const { entries } = await request(socket, ChatEvents.HISTORY, { roomId });
			assert.equal(
				entries.some(
					({ text }) => text?.includes("private") || text === "Blocked",
				),
				false,
			);
		}
		assert.deepEqual(leaked, []);

		const reconnecting = receive(redSpy, RoomEvents.PLAYER_RECONNECTING);
		blueSpy.disconnect();
		await reconnecting;
		const resumedSpy = await open("chat-blue-spy");
		assert.equal((await privateHistory(resumedSpy)).entries.length, 2);
		assert.equal(
			(await general(resumedSpy, "Still blocked")).code,
			"CHAT_READ_ONLY",
		);

		const finished = receiveCodenamesPhase(redSpy, "game-over");
		assert.equal(
			(await request(redOperative, RoomEvents.LEAVE, { roomId })).ok,
			true,
		);
		await finished;
		assert.equal((await privateHistory(redSpy)).code, "CHAT_UNAVAILABLE");
		assert.equal(
			(await privateSend(resumedSpy, "Too late")).code,
			"CHAT_UNAVAILABLE",
		);
		assert.equal((await general(redSpy, "After the match")).ok, true);
		assert.equal((await general(spectator, "Spectator after the match")).ok, true);
	},
);

test(
	"Codenames two-player test runs an automated turn against a spymaster and operative",
	{ timeout: 10_000 },
	async (t) => {
		const previousFlag = process.env.CODENAMES_TEST_DUET;
		const previousDebug = process.env.CODENAMES_DEBUG_STATE;
		const previousMode = process.env.NODE_ENV;
		process.env.CODENAMES_TEST_DUET = "1";
		process.env.CODENAMES_DEBUG_STATE = "1";
		process.env.NODE_ENV = "development";
		const debug = t.mock.method(console, "debug", () => {});
		t.after(() => {
			if (previousFlag === undefined) delete process.env.CODENAMES_TEST_DUET;
			else process.env.CODENAMES_TEST_DUET = previousFlag;
			if (previousDebug === undefined) delete process.env.CODENAMES_DEBUG_STATE;
			else process.env.CODENAMES_DEBUG_STATE = previousDebug;
			if (previousMode === undefined) delete process.env.NODE_ENV;
			else process.env.NODE_ENV = previousMode;
		});
		const results = [];
		const { newClient } = await startServer(t, {
			saveMatch: (match) => results.push(match),
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${CODENAMES_GAME_ID}`, { auth: { ticket } }));
		const [host, guest] = await Promise.all([
			open("duet-host"),
			open("duet-guest"),
		]);
		const { roomDetail } = await request(host, RoomEvents.CREATE, {
			name: "Duet test",
			firstPlayerMode: "blue-first",
			wordLanguage: "ko",
		});
		assert.equal(roomDetail.duetTestEnabled, true);
		const roomId = roomDetail.id;
		await request(guest, RoomEvents.JOIN, { roomId });
		const waiting = (socket, action, details) =>
			request(socket, CODENAMES_WAITING_EVENT, { roomId, action, ...details });
		await waiting(host, "team", { team: "red" });
		await waiting(guest, "team", { team: "blue" });
		await waiting(guest, "ready", { isReady: true });
		assert.equal((await waiting(host, "start")).code, "TEAMS_INVALID");
		await waiting(guest, "team", { team: "red" });
		await waiting(host, "volunteer", { wantsSpymaster: true });
		await waiting(guest, "ready", { isReady: true });
		process.env.NODE_ENV = "production";
		assert.equal((await waiting(host, "start")).code, "TEAMS_INVALID");
		process.env.NODE_ENV = "development";

		const firstHumanTurn = new Promise((resolve) => {
			const listener = ({ state }) => {
				if (state?.phase !== "clue-giving") return;
				guest.off(CodenamesGameEvents.STATE, listener);
				resolve(state);
			};
			guest.on(CodenamesGameEvents.STATE, listener);
		});
		assert.equal((await waiting(host, "start")).ok, true);
		const logs = debug.mock.calls.map(({ arguments: [message] }) =>
			JSON.parse(message),
		);
		assert.equal(logs.length, 1);
		assert.equal(logs[0].event, "codenames.match.initialState");
		assert.equal(logs[0].state.phase, "automated-turn");
		assert.equal(
			logs[0].state.tiles.every((tile) => !tile.revealed && tile.identity),
			true,
		);
		const first = await firstHumanTurn;
		assert.equal(first.automatedTeam, "blue");
		assert.equal(first.wordLanguage, "ko");
		assert.equal(new Set(first.tiles.map(({ word }) => word)).size, 25);
		assert.ok(
			first.tiles.every(({ word }) => /^[가-힣]+(?: [가-힣]+)*$/u.test(word)),
		);
		assert.equal(first.currentTeam, "red");
		assert.equal(first.turnNumber, 2);
		assert.deepEqual(
			first.history
				.filter(({ type }) => type === "reveal")
				.map(({ identity, automated }) => ({ identity, automated })),
			[{ identity: "blue", automated: true }],
		);
		assert.equal(first.remainingAgents.blue, 8);
		assert.equal(first.tiles.filter((tile) => "identity" in tile).length, 1);
		const read = async (socket) =>
			(await request(socket, CodenamesGameEvents.REQUEST_STATE, { roomId }))
				.state;
		const key = await read(host);
		assert.equal(
			key.players.find(({ userId }) => userId === "duet-host").role,
			"spymaster",
		);
		assert.equal(
			key.players.find(({ userId }) => userId === "duet-guest").role,
			"operative",
		);
		const play = (socket, action) =>
			request(socket, CodenamesGameEvents.ACTION, {
				roomId,
				matchId: key.matchId,
				action,
			});
		assert.equal(
			(
				await play(guest, {
					type: "clue",
					word: "Sea",
					number: 2,
					turnNumber: 2,
				})
			).code,
			"CLUE_UNAVAILABLE",
		);
		assert.equal(
			(
				await play(host, {
					type: "clue",
					word: "Sea-life",
					number: 2,
					turnNumber: 2,
				})
			).code,
			"INVALID_CLUE",
		);
		assert.equal(
			(
				await play(host, {
					type: "clue",
					word: "Sea",
					number: 2,
					turnNumber: 2,
				})
			).ok,
			true,
		);
		const { roundId } = await read(guest);
		const correct = key.tiles.find(({ identity }) => identity === "red");
		const assassin = key.tiles.find(({ identity }) => identity === "assassin");
		assert.equal(
			(await play(guest, { type: "confirm", roundId: "stale" })).code,
			"STALE_ROUND",
		);
		assert.equal(
			(
				await play(guest, {
					type: "select",
					roundId,
					choice: { type: "tile", tileId: correct.id },
				})
			).ok,
			true,
		);
		const continuedVote = new Promise((resolve) => {
			const listener = ({ state }) => {
				if (state?.phase !== "voting" || state.roundId === roundId) return;
				guest.off(CodenamesGameEvents.STATE, listener);
				resolve(state);
			};
			guest.on(CodenamesGameEvents.STATE, listener);
		});
		assert.equal((await play(guest, { type: "confirm", roundId })).ok, true);
		const nextVote = await continuedVote;
		assert.equal(nextVote.phase, "voting");
		assert.equal(nextVote.clue.word, "Sea");
		assert.equal(nextVote.guessesRemaining, 2);
		assert.equal(
			(
				await play(guest, {
					type: "select",
					roundId: nextVote.roundId,
					choice: { type: "end-turn" },
				})
			).ok,
			true,
		);
		assert.equal(
			(
				await play(guest, {
					type: "select",
					roundId: nextVote.roundId,
					choice: { type: "tile", tileId: assassin.id },
				})
			).ok,
			true,
		);
		const finished = receiveCodenamesPhase(guest, "game-over");
		assert.equal(
			(await play(guest, { type: "confirm", roundId: nextVote.roundId })).ok,
			true,
		);
		assert.equal((await finished).winner, "blue");
		assert.equal(results.length, 0);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"room sessions follow the current connection without taking over a live tab",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity: (socket) => {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${VALE_GAME_ID}`, { auth: { ticket } }));
		const host = await open("session-host");
		const guest = await open("session-guest");
		const otherTab = await open("session-host");

		const createdSession = receive(host, RoomEvents.SESSION);
		const {
			roomDetail: { id: roomId },
		} = await request(host, RoomEvents.CREATE, {
			name: "Current room",
			maxPlayers: 2,
			isPrivate: true,
			password: "private room password",
		});
		const summary = await createdSession;
		assert.equal(summary.id, roomId);
		assert.equal(summary.name, "Current room");
		assert.equal(summary.status, "waiting");
		assert.equal(summary.currentPlayers, 1);
		assert.equal("password" in summary, false);

		const readSession = (socket) => {
			const response = receive(socket, RoomEvents.SESSION);
			socket.emit(RoomEvents.SESSION, { roomId });
			return response;
		};
		assert.equal(await readSession(otherTab), null);
		assert.equal(await readSession(guest), null);

		const joined = receive(host, RoomEvents.JOINED);
		assert.equal(
			(
				await request(guest, RoomEvents.JOIN, {
					roomId,
					password: "private room password",
				})
			).ok,
			true,
		);
		assert.equal((await joined).roomDetail.currentPlayers, 2);

		const disconnected = receive(guest, RoomEvents.PLAYER_RECONNECTING);
		host.disconnect();
		await disconnected;
		assert.equal((await readSession(otherTab)).currentPlayers, 2);
		assert.equal((await readSession(otherTab)).id, roomId);

		const released = receive(otherTab, RoomEvents.SESSION);
		assert.equal(
			(await request(otherTab, RoomEvents.LEAVE, { roomId })).ok,
			true,
		);
		assert.equal(await released, null);
		await request(guest, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Splendor deals a board once after host and readiness checks, and resumes with the same public board",
	{ timeout: 8_000 },
	async (t) => {
		const { newClient } = await startServer(t, {
			resolveIdentity: (socket) => {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${SPLENDOR_GAME_ID}`, { auth: { ticket } }));
		const host = await open("deal-host");
		const guest = await open("deal-guest");
		const watcher = await open("deal-watcher");
		const lateWatcher = await open("deal-late-watcher");
		const created = await request(host, RoomEvents.CREATE, {
			name: "Deal test",
			maxPlayers: 2,
			allowSpectators: true,
		});
		const { id: roomId, board } = created.roomDetail;
		assert.equal(board, null);
		assert.equal(
			(await request(host, SPLENDOR_START_EVENT, { roomId })).code,
			"NEED_PLAYERS",
		);
		assert.equal((await request(guest, RoomEvents.JOIN, { roomId })).ok, true);
		assert.equal(
			(await request(watcher, RoomEvents.JOIN, { roomId })).ok,
			true,
		);
		assert.equal(
			(await request(guest, SPLENDOR_START_EVENT, { roomId })).code,
			"NOT_HOST",
		);
		assert.equal(
			(await request(host, SPLENDOR_START_EVENT, { roomId })).code,
			"PLAYERS_NOT_READY",
		);
		host.emit(RoomEvents.READY);
		const afterHostReady = await request(host, RoomEvents.RESUME, { roomId });
		assert.equal(
			afterHostReady.roomDetail.players.find(
				({ userId }) => userId === "deal-host",
			).isReady,
			true,
		);
		const ready = receive(host, RoomEvents.UPDATED);
		const watcherReady = receive(watcher, RoomEvents.UPDATED);
		guest.emit(RoomEvents.READY);
		await Promise.all([ready, watcherReady]);

		const publicUpdate = receive(watcher, RoomEvents.UPDATED);
		const started = await request(host, SPLENDOR_START_EVENT, { roomId });
		assert.equal(started.ok, true);
		assert.equal(started.roomDetail.status, "in-progress");
		const deal = started.roomDetail.board;
		assert.deepEqual((await publicUpdate).roomDetail.board, deal);
		const spectatorJoined = receive(host, ChatEvents.ENTRY);
		const watching = await request(lateWatcher, RoomEvents.JOIN, { roomId });
		assert.equal(watching.ok, true);
		assert.deepEqual(watching.roomDetail.board, deal);
		const { entry: spectatorEntry } = await spectatorJoined;
		assert.equal(spectatorEntry.kind, "join");
		assert.equal(spectatorEntry.role, "spectator");
		assert.equal(spectatorEntry.username, "deal-late-watcher");
		assert.deepEqual(Object.values(deal.supply).sort(), [4, 4, 4, 4, 4, 5]);
		assert.equal(deal.nobles.length, 3);
		assert.equal(new Set(deal.nobles).size, 3);
		assert.deepEqual(deal.remaining, { 1: 36, 2: 26, 3: 16 });
		assert.equal(
			new Set(
				Object.values(deal.market)
					.flat()
					.map((card) => JSON.stringify(card)),
			).size,
			12,
		);
		assert.equal("decks" in deal, false);
		assert.equal(
			(await request(host, SPLENDOR_START_EVENT, { roomId })).code,
			"GAME_IN_PROGRESS",
		);

		const resumedGuest = await open("deal-guest");
		assert.deepEqual(
			(await request(resumedGuest, RoomEvents.RESUME, { roomId })).roomDetail
				.board,
			deal,
		);
		const reset = receive(host, RoomEvents.LEFT);
		assert.equal(
			(await request(resumedGuest, RoomEvents.LEAVE, { roomId })).ok,
			true,
		);
		const waiting = (await reset).roomDetail;
		assert.equal(waiting.status, "waiting");
		assert.equal(waiting.board, null);
		await request(lateWatcher, RoomEvents.LEAVE, { roomId });
		await request(watcher, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

async function splendorSocketRoom(t, options) {
	const { newClient } = await startServer(t, {
		resolveIdentity: (socket) => {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
		saveMatch: options?.saveMatch,
	});
	const open = (ticket) =>
		connect(newClient(`/${SPLENDOR_GAME_ID}`, { auth: { ticket } }));
	const host = await open("socket-host");
	const guest = await open("socket-guest");
	const created = await request(host, RoomEvents.CREATE, {
		name: "Splendor gameplay",
		maxPlayers: 2,
		allowSpectators: true,
		...options?.settings,
	});
	const roomId = created.roomDetail.id;
	const join = (socket) => request(socket, RoomEvents.JOIN, { roomId });
	const state = async (socket) => {
		const reply = await request(socket, SplendorGameEvents.REQUEST_STATE, {
			roomId,
		});
		assert.equal(reply.ok, true);
		return reply.state;
	};
	const start = async () => {
		const ready = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.READY);
		await ready;
		const pushed = receive(host, SplendorGameEvents.STATE);
		const guestPushed = receive(guest, SplendorGameEvents.STATE);
		assert.equal(
			(await request(host, SPLENDOR_START_EVENT, { roomId })).ok,
			true,
		);
		await guestPushed;
		return pushed;
	};
	assert.equal((await join(guest)).ok, true);
	const act = (socket, { matchId, revision }, action) =>
		request(socket, SplendorGameEvents.ACTION, {
			roomId,
			matchId,
			revision,
			action,
		});
	return { open, host, guest, roomId, join, state, start, act };
}

test(
	"Splendor validates room score and pace settings and publishes them through match start",
	{ timeout: 8_000 },
	async (t) => {
		const { open, host, guest, roomId, start, state } =
			await splendorSocketRoom(t, { settings: { maxScore: 20 } });
		const newcomer = await open("invalid-score");
		assert.equal(
			(
				await request(newcomer, RoomEvents.CREATE, {
					name: "Invalid score",
					maxScore: 30,
				})
			).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(
				await request(newcomer, RoomEvents.CREATE, {
					name: "Invalid pace",
					pace: "unknown",
				})
			).code,
			"INVALID_PAYLOAD",
		);
		assert.equal(
			(await request(guest, RoomEvents.RESUME, { roomId })).roomDetail.maxScore,
			20,
		);
		const lobby = receive(newcomer, LobbyEvents.ROOMS);
		newcomer.emit(LobbyEvents.GET_ROOMS);
		assert.equal((await lobby).find(({ id }) => id === roomId).maxScore, 20);

		const invalid = receive(host, RoomEvents.ERROR);
		host.emit(RoomEvents.UPDATE, { roomId, maxScore: "25" });
		assert.equal((await invalid).code, "INVALID_PAYLOAD");
		assert.equal(
			(await request(guest, RoomEvents.RESUME, { roomId })).roomDetail.maxScore,
			20,
		);

		const updated = receive(guest, RoomEvents.UPDATED);
		const lobbyUpdated = receive(newcomer, LobbyEvents.ROOM_UPDATED);
		host.emit(RoomEvents.UPDATE, { roomId, maxScore: 25, pace: "fast" });
		const { roomDetail } = await updated;
		assert.equal(roomDetail.maxScore, 25);
		assert.equal(roomDetail.pace, "fast");
		const lobbyRoom = await lobbyUpdated;
		assert.equal(lobbyRoom.maxScore, 25);
		assert.equal(lobbyRoom.pace, "fast");
		const renamed = receive(guest, RoomEvents.UPDATED);
		host.emit(RoomEvents.UPDATE, { roomId, name: "Renamed" });
		assert.equal((await renamed).roomDetail.maxScore, 25);

		const initial = await start();
		assert.equal(initial.maxScore, 25);
		assert.equal(initial.timer.kind, "turn");
		assert.equal(initial.timer.durationMs, 30_000);
		const locked = receive(host, RoomEvents.ERROR);
		host.emit(RoomEvents.UPDATE, { roomId, maxScore: 15 });
		assert.equal((await locked).code, "GAME_IN_PROGRESS");
		const guestState = await state(guest);
		assert.equal(guestState.maxScore, 25);
		assert.equal(guestState.timer.endsAt, initial.timer.endsAt);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Splendor publishes random seats at match start and preserves the waiting roster",
	{ timeout: 8_000 },
	async (t) => {
		const { host, guest, roomId, start, state } = await splendorSocketRoom(t);
		const roster = ["socket-host", "socket-guest"];
		const roomDetail = async () =>
			(await request(guest, RoomEvents.RESUME, { roomId })).roomDetail;
		assert.equal((await roomDetail()).seatOrder, "in-order");

		const invalid = receive(host, RoomEvents.ERROR);
		host.emit(RoomEvents.UPDATE, { roomId, seatOrder: "unknown" });
		assert.equal((await invalid).code, "INVALID_PAYLOAD");

		const updated = receive(guest, RoomEvents.UPDATED);
		host.emit(RoomEvents.UPDATE, { roomId, seatOrder: "random" });
		const waiting = (await updated).roomDetail;
		assert.equal(waiting.seatOrder, "random");
		assert.deepEqual(
			waiting.players.map(({ userId }) => userId),
			roster,
		);
		assert.equal(await state(guest), null);

		const initial = await start();
		assert.equal(initial.firstPlayerId, initial.seatUserIds[0]);
		assert.deepEqual(initial.seatUserIds.toSorted(), roster.toSorted());
		assert.deepEqual((await state(guest)).seatUserIds, initial.seatUserIds);
		assert.deepEqual(
			(await roomDetail()).players.map(({ userId }) => userId),
			roster,
		);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"the host can shuffle waiting seats in either mode and every room member receives the same order",
	{ timeout: 8_000 },
	async (t) => {
		const { open, host, guest, roomId, join, state } = await splendorSocketRoom(
			t,
			{ settings: { seatOrder: "random" } },
		);
		const watcher = await open("shuffle-watcher");
		assert.equal((await join(watcher)).ok, true);

		const shuffle = (socket, id = roomId) =>
			request(socket, RoomEvents.SHUFFLE_SEATS, { roomId: id });
		assert.equal((await shuffle(guest)).code, "NOT_HOST");
		assert.equal((await shuffle(watcher)).code, "NOT_HOST");
		assert.equal((await shuffle(host, "another-room")).code, "NOT_IN_ROOM");

		const roomUpdates = () =>
			Promise.all(
				[host, guest, watcher].map((member) =>
					receive(member, RoomEvents.UPDATED),
				),
			);
		const ready = roomUpdates();
		guest.emit(RoomEvents.READY);
		const [{ roomDetail: before }] = await ready;
		assert.deepEqual(
			before.players.map(({ userId }) => userId),
			["socket-host", "socket-guest"],
		);
		assert.ok(before.players.every(({ isReady }) => isReady));

		async function shuffleAndCheck(players, seatOrder) {
			const updates = roomUpdates();
			assert.deepEqual(await shuffle(host), { ok: true });
			for (const {
				roomDetail,
				settingsChanged,
				seatsShuffled,
			} of await updates) {
				assert.deepEqual(roomDetail.players, players);
				assert.deepEqual(roomDetail.spectators, before.spectators);
				assert.equal(roomDetail.hostUserId, before.hostUserId);
				assert.equal(roomDetail.seatOrder, seatOrder);
				assert.equal(settingsChanged, undefined);
				assert.equal(seatsShuffled, true);
			}
			const resumed = await request(watcher, RoomEvents.RESUME, { roomId });
			assert.deepEqual(resumed.roomDetail.players, players);
		}

		await shuffleAndCheck(before.players.toReversed(), "random");
		const updated = roomUpdates();
		host.emit(RoomEvents.UPDATE, { roomId, seatOrder: "in-order" });
		const [{ roomDetail: inOrder }] = await updated;
		assert.equal(inOrder.seatOrder, "in-order");
		await shuffleAndCheck(before.players, "in-order");
		const shuffledSeats = before.players.toReversed();
		await shuffleAndCheck(shuffledSeats, "in-order");

		assert.equal(
			(await request(host, SPLENDOR_START_EVENT, { roomId })).ok,
			true,
		);
		assert.equal((await state(guest)).firstPlayerId, "socket-guest");
		assert.equal((await shuffle(host)).code, "SHUFFLE_SEATS_UNAVAILABLE");
		const inProgress = await request(host, RoomEvents.RESUME, { roomId });
		assert.deepEqual(inProgress.roomDetail.players, shuffledSeats);

		for (const member of [watcher, guest, host])
			await request(member, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Splendor gameplay sockets protect private cards, reject stale actions, and restore a pending choice",
	{ timeout: 8_000 },
	async (t) => {
		const { open, host, guest, roomId, join, state, start, act } =
			await splendorSocketRoom(t);
		const initial = await start();
		assert.equal(initial.maxScore, 15);
		assert.equal(initial.revision, 0);
		assert.equal(initial.you.turnOptions.type, "action");
		assert.deepEqual(initial.you.turnOptions.reserve.deckTiers, [3, 2, 1]);
		assert.equal(initial.you.turnOptions.reserve.marketCardIds.length, 12);
		assert.equal(initial.market[1][0].cost !== undefined, true);
		assert.equal("decks" in initial, false);
		const watcher = await open("socket-watcher");
		assert.deepEqual(
			await request(watcher, SplendorGameEvents.REQUEST_STATE, { roomId }),
			{ ok: false, code: "NOT_IN_ROOM" },
		);
		const joinView = receive(watcher, SplendorGameEvents.STATE);
		assert.equal((await join(watcher)).ok, true);
		assert.equal((await joinView).you, null);
		assert.deepEqual(await request(host, SplendorGameEvents.ACTION, null), {
			ok: false,
			code: "INVALID_PAYLOAD",
		});

		const game = getBoard(splendorRooms.getRoom(roomId));
		const hostPlayer = game.players.find(
			({ userId }) => userId === "socket-host",
		);
		const startingTokens = { ...hostPlayer.tokens };
		const plannedCard = game.market[1][0];
		const [missingGem] = Object.keys(plannedCard.cost);
		// The blind reservation will grant the Gold token that makes this card affordable.
		Object.assign(hostPlayer.tokens, plannedCard.cost);
		hostPlayer.tokens[missingGem]--;
		assert.equal(
			(await state(host)).you.affordableMarketCardIds.includes(plannedCard.id),
			false,
		);

		const reserve = { type: "reserve-card", source: "deck", tier: 3 };
		assert.deepEqual(await act(watcher, initial, reserve), {
			ok: false,
			code: "NOT_PLAYER",
		});
		assert.deepEqual(await act(guest, initial, reserve), {
			ok: false,
			code: "NOT_YOUR_TURN",
		});
		const updated = receive(watcher, SplendorGameEvents.STATE);
		assert.deepEqual(await act(host, initial, reserve), {
			ok: true,
			matchId: initial.matchId,
			revision: 1,
		});
		const publicView = await updated;
		assert.equal(publicView.you, null);
		assert.equal(publicView.remaining[3], 15);
		assert.equal(publicView.supply.gold, 4);
		assert.equal(publicView.players[0].reservedCount, 1);
		assert.deepEqual(publicView.players[0].reservations, [{ tier: 3 }]);
		assert.equal(publicView.players[0].tokens.gold, 1);
		assert.deepEqual(publicView.history, [
			{
				revision: 1,
				turnNumber: 1,
				round: 1,
				userId: "socket-host",
				type: "reserve-card",
				source: "deck",
				tier: 3,
				gold: 1,
			},
		]);
		const hostView = await state(host);
		const [hidden] = hostView.you.reservedCards;
		assert.equal(hidden.tier, 3);
		assert.equal(hidden.hidden, true);
		assert.equal(hostView.you.turnOptions, null);
		assert.equal(
			hostView.you.affordableMarketCardIds.includes(plannedCard.id),
			true,
		);
		assert.equal(
			hostView.you.affordableMarketCardIds.includes(hidden.id),
			false,
		);
		assert.deepEqual(
			await act(host, hostView, {
				type: "purchase-card",
				source: "market",
				cardId: plannedCard.id,
			}),
			{ ok: false, code: "NOT_YOUR_TURN" },
		);
		assert.equal(JSON.stringify(publicView).includes(hidden.id), false);
		const guestView = await state(guest);
		assert.deepEqual(guestView.you.reservedCards, []);
		assert.equal(JSON.stringify(guestView).includes(hidden.id), false);
		assert.deepEqual(await act(host, initial, reserve), {
			ok: false,
			code: "STALE_STATE",
		});

		Object.assign(hostPlayer.tokens, {
			...startingTokens,
			gold: hostPlayer.tokens.gold,
		});
		const guestPlayer = game.players.find(
			({ userId }) => userId === "socket-guest",
		);
		// Bring the guest to the token limit to exercise the reconnect prompt over the wire.
		Object.assign(guestPlayer.tokens, { sapphire: 4, ruby: 4, gold: 2 });
		Object.assign(game.supply, { sapphire: 0, ruby: 0, gold: 2 });
		assert.deepEqual(
			await act(guest, guestView, {
				type: "take-tokens",
				tokens: { diamond: 2 },
			}),
			{
				ok: true,
				matchId: initial.matchId,
				revision: 2,
			},
		);
		const guestTab = await open("socket-guest");
		assert.deepEqual(
			await request(guestTab, SplendorGameEvents.REQUEST_STATE, { roomId }),
			{ ok: false, code: "NOT_IN_ROOM" },
		);
		const privateState = receive(guestTab, SplendorGameEvents.STATE);
		const replaced = receive(guest, RoomEvents.REPLACED);
		assert.equal(
			(await request(guestTab, RoomEvents.RESUME, { roomId })).ok,
			true,
		);
		assert.equal((await replaced).roomId, roomId);
		const pending = await privateState;
		assert.deepEqual(pending.you.turnOptions, {
			type: "return-tokens",
			count: 2,
			canCancel: true,
		});
		assert.equal(pending.activePlayerId, "socket-guest");
		const watcherView = await state(watcher);
		assert.equal(watcherView.phase, "return-tokens");
		assert.equal(watcherView.you, null);
		const returned = {
			type: "return-tokens",
			tokens: { sapphire: 1, diamond: 1 },
		};
		assert.deepEqual(await act(guest, pending, returned), {
			ok: false,
			code: "NOT_IN_ROOM",
		});
		assert.deepEqual(await act(guestTab, pending, returned), {
			ok: true,
			matchId: initial.matchId,
			revision: 3,
		});
		const hostTurn = await state(host);
		assert.equal(hostTurn.activePlayerId, "socket-host");
		assert.equal(hostTurn.round, 2);
		assert.deepEqual(
			hostTurn.history.map(({ round }) => round),
			[1, 1, 1],
		);
		const marketCard = hostTurn.market[1][0];
		assert.equal(
			(
				await act(host, hostTurn, {
					type: "reserve-card",
					source: "market",
					cardId: marketCard.id,
				})
			).ok,
			true,
		);
		Object.assign(hostPlayer.tokens, marketCard.cost);
		for (const socket of [watcher, guestTab]) {
			const view = await state(socket);
			assert.deepEqual(view.players[0].reservations, [
				{ tier: 3 },
				{ card: marketCard },
			]);
			assert.deepEqual(view.history.at(-1), {
				revision: 4,
				turnNumber: 3,
				round: 2,
				userId: "socket-host",
				type: "reserve-card",
				source: "market",
				tier: marketCard.tier,
				card: marketCard,
				gold: 1,
			});
			assert.deepEqual(
				view.you?.affordableReservedCardIds,
				socket === watcher ? undefined : [],
			);
			assert.equal(JSON.stringify(view).includes(hidden.id), false);
		}
		const ownerView = await state(host);
		assert.deepEqual(ownerView.you.reservedCards, [
			hidden,
			{ ...marketCard, hidden: false },
		]);
		assert.equal(ownerView.you.turnOptions, null);
		assert.equal(
			ownerView.you.affordableReservedCardIds.includes(marketCard.id),
			true,
		);
		assert.equal(
			ownerView.you.affordableMarketCardIds.includes(marketCard.id),
			false,
		);

		const guestTurn = await state(guestTab);
		const purchase = guestTurn.market[1][0];
		Object.assign(guestPlayer.tokens, startingTokens, purchase.cost);
		assert.equal(
			(
				await act(guestTab, guestTurn, {
					type: "purchase-card",
					source: "market",
					cardId: purchase.id,
					payment: purchase.cost,
				})
			).ok,
			true,
		);
		const purchaseView = await state(watcher);
		assert.deepEqual(purchaseView.history.at(-1), {
			revision: 5,
			turnNumber: 4,
			round: 2,
			userId: "socket-guest",
			type: "purchase-card",
			source: "market",
			cardId: purchase.id,
			card: purchase,
			payment: purchase.cost,
		});
		assert.equal(JSON.stringify(purchaseView).includes(hidden.id), false);
		for (const socket of [watcher, guestTab, host])
			await request(socket, RoomEvents.LEAVE, { roomId });
	},
);

test(
	"Splendor sockets save completed results once and seat the previous loser first on the next deal",
	{ timeout: 8_000 },
	async (t) => {
		const saved = [];
		const { host, guest, roomId, state, start, act } = await splendorSocketRoom(
			t,
			{
				saveMatch: (match) => saved.push(match),
				settings: { firstPlayerMode: "loser-first" },
			},
		);
		const initial = await start();
		assert.equal(initial.firstPlayerId, "socket-host");
		const game = getBoard(splendorRooms.getRoom(roomId));
		game.turnNumber = 2;
		const guestPlayer = game.players[1];
		game.nobles = nobles.filter(
			({ id }) => id === "isabella" || id === "machiavelli",
		);
		const colors = ["diamond", "sapphire", "onyx"];
		guestPlayer.purchasedCards = colors.flatMap((bonus) => [
			developmentCards(3).find(
				(card) => card.bonus === bonus && card.number === 1,
			),
			...developmentCards(1)
				.filter((card) => card.bonus === bonus && card.prestigePoints === 0)
				.slice(0, 3),
		]);
		const pendingChoice = receive(guest, SplendorGameEvents.STATE);
		assert.equal(
			(await act(guest, initial, { type: "take-tokens", tokens: { ruby: 2 } }))
				.ok,
			true,
		);
		const choosing = await pendingChoice;
		assert.deepEqual(choosing.you.turnOptions, {
			type: "choose-noble",
			nobleIds: ["isabella", "machiavelli"],
		});
		assert.equal((await state(host)).you.turnOptions, null);

		const finished = receive(host, SplendorGameEvents.STATE);
		const waiting = receive(host, RoomEvents.UPDATED);
		assert.equal(
			(
				await act(guest, choosing, {
					type: "choose-noble",
					nobleId: "isabella",
				})
			).ok,
			true,
		);
		const finalState = await finished;
		assert.equal(finalState.phase, "finished");
		assert.equal(finalState.finalRound, 1);
		assert.equal(finalState.activePlayerId, null);
		assert.equal(finalState.finalStandings[0].displayName, "socket-guest");
		assert.equal(finalState.finalStandings[0].details.prestigePoints, 15);
		const isabella = nobles.find(({ id }) => id === "isabella");
		assert.deepEqual(finalState.history.at(-1).claimedNoble, isabella);
		assert.deepEqual(finalState.finalStandings[0].details.claimedNobles, [
			isabella,
		]);
		assert.deepEqual(
			finalState.finalStandings[0].details.purchasedCards,
			guestPlayer.purchasedCards,
		);
		assert.equal("userId" in finalState.finalStandings[0], false);
		assert.equal((await waiting).roomDetail.status, "waiting");
		assert.equal(await state(host), null);
		assert.equal(saved.length, 1);
		assert.equal(saved[0]._id, initial.matchId);
		assert.equal(saved[0].resultVersion, 2);
		assert.deepEqual(
			saved[0].players[0].details,
			finalState.finalStandings[0].details,
		);
		assert.deepEqual(
			saved[0].players.map(({ userId, rank }) => [userId, rank]),
			[
				["socket-guest", 1],
				["socket-host", 2],
			],
		);
		assert.deepEqual(
			await act(guest, choosing, { type: "choose-noble", nobleId: "isabella" }),
			{
				ok: false,
				code: "NO_ACTIVE_GAME",
			},
		);

		const next = await start();
		assert.equal(next.firstPlayerId, "socket-host");
		assert.notEqual(next.matchId, initial.matchId);
		assert.deepEqual(
			await act(host, initial, { type: "take-tokens", tokens: { diamond: 2 } }),
			{
				ok: false,
				code: "STALE_STATE",
			},
		);
		const ended = receive(host, SplendorGameEvents.ENDED);
		getBoard(splendorRooms.getRoom(roomId)).players[1].purchasedCards.push(
			guestPlayer.purchasedCards[0],
		);
		const left = await request(guest, RoomEvents.LEAVE, { roomId });
		assert.equal(left.ok, true);
		assert.deepEqual(
			left.finalStandings.map(({ status }) => status),
			["abandoned", "forfeited"],
		);
		assert.deepEqual(left.finalStandings[1].details.purchasedCards, [
			guestPlayer.purchasedCards[0],
		]);
		const interrupted = await ended;
		assert.equal(interrupted.reason, "player_left");
		assert.deepEqual(interrupted.finalStandings, left.finalStandings);
		assert.equal(saved.length, 2);
		assert.equal(saved[1]._id, next.matchId);
		assert.equal(saved[1].resultVersion, 2);
		assert.deepEqual(
			saved[1].players[1].details,
			left.finalStandings[1].details,
		);
		assert.deepEqual(
			saved[1].players.map(({ userId, status }) => [userId, status]),
			[
				["socket-host", "abandoned"],
				["socket-guest", "forfeited"],
			],
		);
		await request(host, RoomEvents.LEAVE, { roomId });
		assert.equal(saved.length, 2);
	},
);

test(
	"Codenames saves an approved End Early vote with the team rosters and scores",
	{ timeout: 8_000 },
	async (t) => {
		const saved = [];
		const { newClient } = await startServer(t, {
			saveMatch: (match) => saved.push(match),
			resolveIdentity(socket) {
				const userId = socket.handshake.auth.ticket;
				return { userId, displayName: userId };
			},
		});
		const open = (ticket) =>
			connect(newClient(`/${CODENAMES_GAME_ID}`, { auth: { ticket } }));
		const [host, red, blue, guest, spectator] = await Promise.all(
			[
				"early-host",
				"early-red",
				"early-blue",
				"early-guest",
				"early-spectator",
			].map(open),
		);
		const {
			roomDetail: { id: roomId },
		} = await request(host, RoomEvents.CREATE, {
			name: "End Early",
			firstPlayerMode: "red-first",
			maxPlayers: 4,
			allowSpectators: true,
		});
		for (const socket of [red, blue, guest, spectator])
			assert.equal(
				(await request(socket, RoomEvents.JOIN, { roomId })).ok,
				true,
			);
		const waiting = (socket, action, fields) =>
			request(socket, CODENAMES_WAITING_EVENT, { roomId, action, ...fields });
		for (const [socket, team] of [
			[host, "red"],
			[red, "red"],
			[blue, "blue"],
			[guest, "blue"],
		]) {
			assert.equal((await waiting(socket, "team", { team })).ok, true);
			if (socket !== host)
				assert.equal(
					(await waiting(socket, "ready", { isReady: true })).ok,
					true,
				);
		}
		assert.equal((await waiting(host, "start")).ok, true);
		const startVote = (socket) =>
			request(socket, RoomEvents.VOTE_START, { roomId, kind: "end-early" });
		const cast = (socket, voteId, yes) =>
			request(socket, RoomEvents.VOTE_CAST, { roomId, voteId, yes });
		assert.equal((await startVote(spectator)).code, "UNAVAILABLE");
		const rejected = receive(red, RoomEvents.VOTE_STATE);
		const initialBlueBallot = receive(blue, RoomEvents.VOTE_STATE);
		assert.equal((await startVote(host)).ok, true);
		assert.ok((await initialBlueBallot).vote);
		const closed = receive(blue, RoomEvents.VOTE_STATE);
		assert.equal((await cast(red, (await rejected).vote.id, false)).ok, true);
		assert.equal((await closed).vote, null);
		assert.equal(saved.length, 0);

		const ballot = receive(blue, RoomEvents.VOTE_STATE);
		assert.equal((await startVote(red)).ok, true);
		const { vote } = await ballot;
		const ended = receiveCodenamesPhase(host, "game-over");
		for (const socket of [host, blue])
			assert.equal((await cast(socket, vote.id, true)).ok, true);
		assert.equal(saved.length, 0);
		assert.equal((await cast(guest, vote.id, true)).ok, true);
		const result = await ended;
		assert.equal(result.endReason, "aborted");
		assert.equal(result.winner, null);
		assert.equal(saved.length, 1);
		assert.equal(saved[0]._id, result.matchId);
		assert.equal(saved[0].players.length, 4);
		assert.ok(
			saved[0].players.every(
				(player) => player.status === "abandoned" && player.rank === undefined,
			),
		);
		assert.deepEqual(
			saved[0].players
				.map(({ details }) => [details.team, details.role])
				.sort(),
			[
				["blue", "operative"],
				["blue", "spymaster"],
				["red", "operative"],
				["red", "spymaster"],
			],
		);
		for (const { details } of saved[0].players)
			assert.deepEqual(details.remainingAgents, { red: 9, blue: 8 });
		for (const socket of [spectator, guest, blue, red, host])
			await request(socket, RoomEvents.LEAVE, { roomId });
		assert.equal(saved.length, 1);
	},
);

test(
	"Splendor End Early vote resets the room without saving history",
	{ timeout: 8_000 },
	async (t) => {
		const saved = [];
		const { host, guest, roomId, start, state, act } = await splendorSocketRoom(
			t,
			{ saveMatch: (match) => saved.push(match) },
		);
		const started = await start();
		const ballot = receive(guest, RoomEvents.VOTE_STATE);
		assert.equal(
			(
				await request(host, RoomEvents.VOTE_START, {
					roomId,
					kind: "end-early",
				})
			).ok,
			true,
		);
		const { vote } = await ballot;
		const ended = receive(host, SplendorGameEvents.ENDED);
		const waiting = receive(host, RoomEvents.UPDATED);
		assert.equal(
			(
				await request(guest, RoomEvents.VOTE_CAST, {
					roomId,
					voteId: vote.id,
					yes: true,
				})
			).ok,
			true,
		);
		assert.deepEqual(await ended, {
			roomId,
			matchId: started.matchId,
			reason: "ended_early",
		});
		assert.equal((await waiting).roomDetail.status, "waiting");
		assert.equal(await state(host), null);
		assert.deepEqual(
			await act(host, started, { type: "take-tokens", tokens: { ruby: 2 } }),
			{
				ok: false,
				code: "NO_ACTIVE_GAME",
			},
		);
		await request(guest, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
		assert.deepEqual(saved, []);
	},
);

test(
	"Splendor kick votes are limited to the waiting room and require unanimous agreement",
	{ timeout: 8_000 },
	async (t) => {
		const saved = [];
		const { open, host, guest, roomId, join, start, state } =
			await splendorSocketRoom(t, {
				settings: { maxPlayers: 3 },
				saveMatch: (match) => saved.push(match),
			});
		const kick = { roomId, kind: "kick", targetUserId: "socket-guest" };
		const unavailable = { ok: false, code: "UNAVAILABLE" };
		assert.deepEqual(
			await request(host, RoomEvents.VOTE_START, kick),
			unavailable,
		);

		const third = await open("socket-third");
		assert.equal((await join(third)).ok, true);
		const ready = receive(host, RoomEvents.UPDATED);
		third.emit(RoomEvents.READY);
		await ready;

		const lobbyBallot = receive(third, RoomEvents.VOTE_STATE);
		assert.equal((await request(host, RoomEvents.VOTE_START, kick)).ok, true);
		const { vote: lobbyVote } = await lobbyBallot;
		const cancelled = receive(third, RoomEvents.VOTE_STATE);
		await start();
		assert.deepEqual(await cancelled, { roomId, vote: null });
		assert.deepEqual(
			await request(third, RoomEvents.VOTE_CAST, {
				roomId,
				voteId: lobbyVote.id,
				yes: true,
			}),
			unavailable,
		);
		assert.deepEqual(
			await request(host, RoomEvents.VOTE_START, kick),
			unavailable,
		);
		assert.equal((await state(host)).phase, "action");

		const endBallot = receive(guest, RoomEvents.VOTE_STATE);
		assert.equal(
			(
				await request(host, RoomEvents.VOTE_START, {
					roomId,
					kind: "end-early",
				})
			).ok,
			true,
		);
		const { vote: endVote } = await endBallot;
		const endCast = { roomId, voteId: endVote.id, yes: true };
		assert.equal(
			(await request(guest, RoomEvents.VOTE_CAST, endCast)).ok,
			true,
		);
		const ended = receive(host, SplendorGameEvents.ENDED);
		const reopened = receive(host, RoomEvents.UPDATED);
		assert.equal(
			(await request(third, RoomEvents.VOTE_CAST, endCast)).ok,
			true,
		);
		assert.equal((await ended).reason, "ended_early");
		assert.equal((await reopened).roomDetail.status, "waiting");

		const ballot = receive(third, RoomEvents.VOTE_STATE);
		assert.equal((await request(host, RoomEvents.VOTE_START, kick)).ok, true);
		const { vote } = await ballot;
		assert.equal(vote.kind, "kick");
		assert.equal(vote.targetName, "socket-guest");
		assert.equal(vote.hasVoted, false);
		assert.equal(await state(host), null);
		const cast = { roomId, voteId: vote.id, yes: true };
		assert.deepEqual(
			await request(guest, RoomEvents.VOTE_CAST, cast),
			unavailable,
		);

		const kicked = receive(guest, RoomEvents.KICKED);
		const waiting = receive(host, RoomEvents.LEFT);
		assert.equal((await request(third, RoomEvents.VOTE_CAST, cast)).ok, true);
		assert.deepEqual(await kicked, { roomId });
		const { roomDetail } = await waiting;
		assert.equal(roomDetail.status, "waiting");
		assert.deepEqual(
			roomDetail.players.map(({ userId }) => userId),
			["socket-host", "socket-third"],
		);
		assert.equal(await state(host), null);
		await request(third, RoomEvents.LEAVE, { roomId });
		await request(host, RoomEvents.LEAVE, { roomId });
		assert.deepEqual(saved, []);
	},
);

test("vote events acknowledge missing and non-object payloads", async (t) => {
	const { newClient } = await startServer(t, {
		resolveIdentity: () => ({
			userId: "vote-payload-host",
			displayName: "Host",
		}),
	});
	const socket = await connect(newClient(`/${VALE_GAME_ID}`));
	const { roomDetail } = await request(socket, RoomEvents.CREATE, {
		name: "Vote payload validation",
	});

	try {
		const invalid = { ok: false, code: "INVALID_PAYLOAD" };
		for (const event of [RoomEvents.VOTE_START, RoomEvents.VOTE_CAST]) {
			assert.deepEqual(await socket.timeout(1_500).emitWithAck(event), invalid);
			for (const payload of [null, "not a vote", 1, false, []]) {
				assert.deepEqual(await request(socket, event, payload), invalid);
			}
		}
	} finally {
		assert.equal(
			(await request(socket, RoomEvents.LEAVE, { roomId: roomDetail.id })).ok,
			true,
		);
	}
});

function testAccounts(t) {
	const sessions = new Map();
	const users = new Map();
	t.mock.method(AuthSession, "findOne", ({ _id, expiresAt }) => ({
		session: async () => {
			const session = sessions.get(_id);
			return session?.expiresAt > expiresAt.$gt ? session : null;
		},
	}));
	t.mock.method(AuthSession, "findOneAndDelete", async ({ _id }) => {
		const session = sessions.get(_id);
		sessions.delete(_id);
		return session;
	});
	t.mock.method(AuthSession, "deleteMany", async ({ userId, _id }) => {
		for (const [id, session] of sessions) {
			if (session.userId === userId && id !== _id?.$ne) sessions.delete(id);
		}
	});
	t.mock.method(User, "deleteOne", async ({ _id }) => {
		users.delete(_id);
	});
	t.mock.method(
		User,
		"updateOne",
		async ({ _id, provider, passwordHash }, { $set }) => {
			const user = users.get(_id);
			if (user?.provider !== provider || user.passwordHash !== passwordHash)
				return { matchedCount: 0 };
			Object.assign(user, $set);
			return { matchedCount: 1 };
		},
	);
	t.mock.method(User, "findById", (userId) => ({
		select: async () => users.get(userId),
	}));
	t.mock.method(mongoose.connection, "transaction", async (operation) =>
		operation({}),
	);

	return function createAccountSession(
		user,
		expiresAt = new Date(Date.now() + 60_000),
	) {
		users.set(user.id, user);
		const token = randomBytes(32).toString("base64url");
		const id = tokenHash(token);
		sessions.set(id, { id, userId: user.id, expiresAt });
		return { id, cookie: `boardom_session=${token}` };
	};
}

function postAuth(origin, endpoint, cookie, options = {}) {
	return fetch(`${origin}/api/auth/${endpoint}`, {
		...options,
		method: "POST",
		headers: { ...(cookie && { Cookie: cookie }), ...options.headers },
	});
}

test("first-time setup saves the selected avatar with the display name", async (t) => {
	const createAccountSession = testAccounts(t);
	const user = { id: "new-player", displayName: null, avatarId: "avatar_1" };
	const legacyUser = {
		id: "legacy-client",
		displayName: null,
		avatarId: "avatar_3",
	};
	const account = createAccountSession(user);
	const legacyAccount = createAccountSession(legacyUser);
	const users = new Map([
		[user.id, user],
		[legacyUser.id, legacyUser],
	]);
	t.mock.method(User, "exists", () => ({ collation: async () => null }));
	t.mock.method(
		User,
		"findOneAndUpdate",
		async ({ _id, displayName }, { $set }) => {
			const current = users.get(_id);
			return current?.displayName === displayName
				? Object.assign(current, $set)
				: null;
		},
	);
	const { origin } = await startServer(t, {});

	function setUp(account, details) {
		return postAuth(origin, "setup-display-name", account.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(details),
		});
	}

	const invalid = await setUp(account, {
		displayName: "New Player",
		avatarId: "unknown",
	});
	assert.equal(invalid.status, 400);
	assert.deepEqual(await invalid.json(), { error: "invalidAvatar" });
	assert.equal(user.displayName, null);
	assert.equal(user.avatarId, "avatar_1");

	const locked = await setUp(account, {
		displayName: "New Player",
		avatarId: achievementAvatar.play10,
	});
	assert.equal(locked.status, 400);
	assert.deepEqual(await locked.json(), { error: "invalidAvatar" });

	const completed = await setUp(account, {
		displayName: "New Player",
		avatarId: "avatar_5",
	});
	assert.equal(completed.status, 200);
	assert.equal(user.displayName, "New Player");
	assert.equal(user.avatarId, "avatar_5");
	assert.equal((await completed.json()).user.avatarId, "avatar_5");

	const legacy = await setUp(legacyAccount, { displayName: "Existing Avatar" });
	assert.equal(legacy.status, 200);
	assert.equal((await legacy.json()).user.avatarId, "avatar_3");
});

test("special avatars are available to their designated accounts even after a display name change", async (t) => {
	const createAccountSession = testAccounts(t);
	const owners = new Map();
	t.mock.method(User, "findByIdAndUpdate", async (id, { $set }) => {
		assert.ok(owners.has(id));
		return Object.assign(owners.get(id), $set);
	});
	const { origin } = await startServer(t, {});

	const selectAvatar = ({ cookie }, avatarId) =>
		postAuth(origin, "profile", cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ avatarId }),
		});
	const cases = [
		["6b1a3e9f2dda6112d569d514", "midew", achievementAvatar.miduck],
		["6b1b69359a1a78f059c69f31", "sleepisgood", achievementAvatar.sleeplendor],
		["6b18ec566f186b46db4fc7d8", "yaa", achievementAvatar.lux],
		["6b24d0281c4bcccd26232e89", "ttubie", achievementAvatar.ttubi],
		["6b1a6f8d84f75b880ca4f1ea", "Chikorita", achievementAvatar.chikorita],
	];
	for (const [id, displayName, avatarId] of cases) {
		const owner = { id, displayName: "Renamed player", avatarId: "avatar_1" };
		owners.set(id, owner);
		const ownerSession = createAccountSession(owner);
		const namesakeSession = createAccountSession({
			id: new mongoose.Types.ObjectId().toHexString(),
			displayName,
			avatarId: "avatar_1",
		});
		const rejected = await selectAvatar(namesakeSession, avatarId);
		assert.equal(rejected.status, 400);
		assert.deepEqual(await rejected.json(), { error: "invalidAvatar" });
		const selected = await selectAvatar(ownerSession, avatarId);
		assert.equal(selected.status, 200);
		const { user } = await selected.json();
		assert.equal(user.avatarId, avatarId);
		assert.deepEqual(user.avatarUnlocks, [avatarId]);
		assert.deepEqual(user.seenAvatars, [avatarId]);
	}
});

async function getTicket(origin, account) {
	const response = await postAuth(origin, "socket-ticket", account.cookie);
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "no-store");
	return (await response.json()).ticket;
}

test("a successful room creation earns the avatar, while joining and taking over do not", async (t) => {
	const createSession = testAccounts(t);
	const creatorAccount = createSession({ id: "room-creator" });
	const successorAccount = createSession({ id: "room-successor" });
	const unlocks = new Map();
	const seen = new Map();
	t.mock.method(User, "findById", (id) => ({
		lean: async () => null,
		select: async () => ({
			id,
			avatarUnlocks: unlocks.get(id),
			seenAvatars: seen.get(id),
		}),
	}));
	t.mock.method(User, "findOneAndUpdate", ({ _id }, { $addToSet }) => ({
		lean: async () => {
			const previous = unlocks.get(_id) ?? [];
			unlocks.set(_id, [
				...new Set([...previous, ...$addToSet.avatarUnlocks.$each]),
			]);
			return { avatarUnlocks: previous };
		},
	}));
	t.mock.method(
		User,
		"updateOne",
		async ({ _id, avatarUnlocks }, { $addToSet }) => {
			if (!unlocks.get(_id)?.includes(avatarUnlocks))
				return { matchedCount: 0 };
			seen.set(_id, [
				...new Set([...(seen.get(_id) ?? []), $addToSet.seenAvatars]),
			]);
			return { matchedCount: 1 };
		},
	);
	const { origin, newClient } = await startServer(t, {
		enableFriends: true,
		resolveIdentity(socket) {
			const userId = socket.handshake.auth.ticket;
			return { userId, displayName: userId };
		},
		async acquireMembership(userId) {
			return {
				user: { displayName: userId, avatarId: "avatar_1" },
				isActive: () => true,
				release: async () => {},
				recordRoomCreation: () => recordRoomCreation(userId),
			};
		},
	});
	const open = (ticket) =>
		connect(newClient(`/${VALE_GAME_ID}`, { auth: { ticket } }));
	const creator = await open("room-creator");
	const successor = await open("room-successor");
	const creatorUpdates = await connect(
		newClient("/friends", { auth: { ticket: "room-creator" } }),
	);
	const successorUpdates = await connect(
		newClient("/friends", { auth: { ticket: "room-successor" } }),
	);
	const creatorEvents = [];
	const successorEvents = [];
	creatorUpdates.on(AVATARS_UNLOCKED_EVENT, (ids) => creatorEvents.push(ids));
	successorUpdates.on(AVATARS_UNLOCKED_EVENT, (ids) =>
		successorEvents.push(ids),
	);
	assert.equal(
		(await request(creator, RoomEvents.CREATE, { name: "" })).ok,
		false,
	);
	assert.equal(unlocks.size, 0);

	const unlocked = receive(creatorUpdates, AVATARS_UNLOCKED_EVENT);
	const created = await request(creator, RoomEvents.CREATE, {
		name: "Avatar room",
	});
	assert.equal(created.ok, true);
	const roomNotice = { ids: [achievementAvatar.createRoom] };
	assert.deepEqual(await unlocked, roomNotice);
	const roomId = created.roomDetail.id;
	assert.equal(
		(await request(successor, RoomEvents.JOIN, { roomId })).ok,
		true,
	);
	assert.equal(
		(
			await request(creator, RoomEvents.TRANSFER_HOST, {
				roomId,
				targetUserId: "room-successor",
			})
		).ok,
		true,
	);
	assert.deepEqual([...unlocks.keys()], ["room-creator"]);
	await request(creator, RoomEvents.LEAVE, { roomId });
	await request(successor, RoomEvents.LEAVE, { roomId });
	const nextRoom = await request(creator, RoomEvents.CREATE, {
		name: "Another avatar room",
	});
	assert.equal(nextRoom.ok, true);
	await request(creator, RoomEvents.LEAVE, { roomId: nextRoom.roomDetail.id });
	assert.deepEqual(creatorEvents, [roomNotice]);
	assert.deepEqual(successorEvents, []);

	const markSeen = (account) =>
		postAuth(origin, "avatars/seen", account.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ avatarId: achievementAvatar.createRoom }),
		});
	assert.equal((await markSeen(successorAccount)).status, 400);
	const marked = receive(creatorUpdates, AVATAR_SEEN_EVENT);
	assert.equal((await markSeen(creatorAccount)).status, 204);
	assert.equal(await marked, achievementAvatar.createRoom);
	const response = await fetch(`${origin}/api/auth/session`, {
		headers: { Cookie: creatorAccount.cookie },
	});
	assert.deepEqual((await response.json()).user.seenAvatars, [
		achievementAvatar.createRoom,
	]);
});

test(
	"Splendor shares account sessions and room behavior while keeping rooms and chat in its own namespace",
	{ timeout: 8_000 },
	async (t) => {
		const createAccountSession = testAccounts(t);
		const users = ["Host", "Guest", "Spectator", "Vale host"].map(
			(displayName) => ({
				id: new mongoose.Types.ObjectId().toHexString(),
				username: displayName,
				displayName,
			}),
		);
		const accounts = users.map((user) => createAccountSession(user));
		const leases = new Set();
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
			async acquireMembership(userId) {
				if (leases.has(userId)) return null;
				leases.add(userId);
				return {
					user: users.find(({ id }) => id === userId),
					isActive: () => leases.has(userId),
					release: async () => {
						leases.delete(userId);
					},
				};
			},
		});
		const splendor = `/${SPLENDOR_GAME_ID}`;
		const vale = `/${VALE_GAME_ID}`;
		const open = async (namespace, account) =>
			connect(
				newClient(namespace, {
					auth: { ticket: await getTicket(origin, account) },
				}),
			);
		await assert.rejects(connect(newClient(splendor)), {
			message: "UNAUTHORIZED",
		});
		const host = await open(splendor, accounts[0]);
		const guest = await open(splendor, accounts[1]);
		const watcher = await open(splendor, accounts[2]);
		const valeHost = await open(vale, accounts[3]);
		const valeAsHost = await open(vale, accounts[0]);

		const created = await request(host, RoomEvents.CREATE, {
			name: " Gem room ",
			isPublic: false,
			password: "gem room password",
			firstPlayerMode: "loser-first",
			allowSpectators: true,
			maxPlayers: 2,
		});
		assert.equal(created.ok, true);
		const { id: roomId } = created.roomDetail;
		assert.equal(created.roomDetail.name, "Gem room");
		assert.equal(created.roomDetail.isPublic, false);
		assert.equal(created.roomDetail.firstPlayerMode, "loser-first");
		assert.equal("password" in created.roomDetail, false);
		assert.equal(created.roomDetail.pace, "chill");

		const valeRoom = await request(valeHost, RoomEvents.CREATE, {
			name: "Vale room",
			isPrivate: true,
			password: "vale password",
		});
		assert.equal(valeRoom.ok, true);
		const valeList = receive(valeAsHost, LobbyEvents.ROOMS);
		const splendorList = receive(guest, LobbyEvents.ROOMS);
		valeAsHost.emit(LobbyEvents.GET_ROOMS);
		guest.emit(LobbyEvents.GET_ROOMS);
		assert.deepEqual(
			(await valeList).map(({ id }) => id),
			[valeRoom.roomDetail.id],
		);
		const listed = await splendorList;
		assert.deepEqual(
			listed.map(({ id }) => id),
			[roomId],
		);
		assert.equal("password" in listed[0], false);
		const conflict = await request(valeAsHost, RoomEvents.CREATE, {
			name: "Second room",
		});
		assert.equal(conflict.code, "ALREADY_IN_ROOM");
		const { currentRoom } = conflict;
		assert.deepEqual(
			{
				gameId: currentRoom.gameId,
				id: currentRoom.id,
				name: currentRoom.name,
				status: currentRoom.status,
				currentPlayers: currentRoom.currentPlayers,
				maxPlayers: currentRoom.maxPlayers,
			},
			{
				gameId: SPLENDOR_GAME_ID,
				id: roomId,
				name: "Gem room",
				status: "waiting",
				currentPlayers: 1,
				maxPlayers: 2,
			},
		);
		assert.equal("password" in currentRoom, false);
		assert.equal(
			(
				await request(watcher, RoomEvents.JOIN, {
					roomId: valeRoom.roomDetail.id,
				})
			).code,
			"ROOM_NOT_FOUND",
		);
		assert.equal(
			(await request(guest, RoomEvents.JOIN, { roomId, password: "wrong" }))
				.code,
			"WRONG_PASSWORD",
		);

		const join = (socket) =>
			request(socket, RoomEvents.JOIN, {
				roomId,
				password: "gem room password",
			});
		const playerJoined = receive(host, ChatEvents.ENTRY);
		assert.equal((await join(guest)).roomDetail.players.length, 2);
		assert.equal((await playerJoined).entry.kind, "join");
		assert.equal(
			(await join(watcher)).roomDetail.spectators[0].userId,
			users[2].id,
		);
		assert.equal(
			findRoomPeer(users[0].id, users[2].id).identity.displayName,
			"Spectator",
		);
		assert.equal(findRoomPeer(users[0].id, users[3].id), null);

		const ready = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.READY);
		const readyUpdate = await ready;
		assert.equal(readyUpdate.roomDetail.players[1].isReady, true);
		assert.equal(readyUpdate.settingsChanged, undefined);
		const chat = receive(host, ChatEvents.ENTRY);
		assert.equal(
			(
				await request(watcher, ChatEvents.SEND, {
					roomId,
					requestId: "welcome",
					text: "Hello",
				})
			).ok,
			true,
		);
		assert.equal((await chat).entry.text, "Hello");
		assert.equal(
			(await request(valeHost, ChatEvents.HISTORY, { roomId })).code,
			"NOT_IN_ROOM",
		);

		const switched = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
		assert.equal((await switched).roomDetail.spectators.length, 2);
		const seated = receive(host, ChatEvents.ENTRY);
		guest.emit(RoomEvents.SET_ROLE, { roomId, role: "player" });
		const { entry: seatEntry } = await seated;
		assert.equal(seatEntry.kind, "role");
		assert.equal(seatEntry.role, "player");
		const spectatingAgain = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
		assert.equal((await spectatingAgain).roomDetail.spectators.length, 2);
		const reconnected = receive(host, RoomEvents.UPDATED);
		const newGuest = await open(splendor, accounts[1]);
		const replaced = receive(guest, RoomEvents.REPLACED);
		assert.equal(
			(await request(newGuest, RoomEvents.RESUME, { roomId })).ok,
			true,
		);
		await replaced;
		await reconnected;
		const history = await request(newGuest, ChatEvents.HISTORY, { roomId });
		assert.equal(
			history.entries.some(({ text }) => text === "Hello"),
			true,
		);
		assert.equal(
			(await request(guest, ChatEvents.HISTORY, { roomId })).code,
			"NOT_IN_ROOM",
		);

		const confirmation = receive(host, RoomEvents.ERROR);
		host.emit(RoomEvents.UPDATE, { roomId, allowSpectators: false });
		assert.equal((await confirmation).code, "CONFIRM_REMOVE_SPECTATORS");
		const disabled = receive(newGuest, RoomEvents.SPECTATING_DISABLED);
		const spectatorLeft = receive(host, ChatEvents.ENTRY);
		const updated = receive(host, RoomEvents.UPDATED);
		host.emit(RoomEvents.UPDATE, {
			roomId,
			name: "Open Splendor",
			isPublic: true,
			firstPlayerMode: "randomized",
			allowSpectators: false,
			confirmRemoveSpectators: true,
		});
		await disabled;
		assert.equal((await spectatorLeft).entry.kind, "leave");
		const { roomDetail, settingsChanged } = await updated;
		assert.equal(settingsChanged, true);
		assert.equal(roomDetail.isPublic, true);
		assert.equal(roomDetail.firstPlayerMode, "randomized");
		assert.equal(roomDetail.allowSpectators, false);
		assert.deepEqual(roomDetail.spectators, []);
		const unchanged = receive(host, RoomEvents.UPDATED);
		host.emit(RoomEvents.UPDATE, { roomId, name: "Open Splendor" });
		assert.equal((await unchanged).settingsChanged, undefined);
		const joinVale = {
			roomId: valeRoom.roomDetail.id,
			password: "vale password",
		};
		const leaveRoom = { gameId: SPLENDOR_GAME_ID, roomId };
		const staleConfirmation = await request(valeAsHost, RoomEvents.JOIN, {
			...joinVale,
			leaveRoom: { ...leaveRoom, roomId: valeRoom.roomDetail.id },
		});
		assert.equal(staleConfirmation.code, "ALREADY_IN_ROOM");
		const wrongPassword = await request(valeAsHost, RoomEvents.JOIN, {
			...joinVale,
			leaveRoom,
			password: "wrong",
		});
		assert.equal(wrongPassword.code, "WRONG_PASSWORD");
		assert.equal(
			(await request(valeAsHost, RoomEvents.JOIN, joinVale)).currentRoom.id,
			roomId,
		);
		const left = receive(host, RoomEvents.LEFT);
		assert.equal(
			(await request(valeAsHost, RoomEvents.JOIN, { ...joinVale, leaveRoom }))
				.ok,
			true,
		);
		assert.equal((await left).roomId, roomId);

		const nextRoom = await request(valeAsHost, RoomEvents.CREATE, {
			name: "Second room",
			leaveRoom: { gameId: VALE_GAME_ID, roomId: valeRoom.roomDetail.id },
		});
		assert.equal(nextRoom.ok, true);
		assert.equal(nextRoom.roomDetail.name, "Second room");
		assert.equal(
			(
				await request(valeAsHost, RoomEvents.LEAVE, {
					roomId: nextRoom.roomDetail.id,
				})
			).ok,
			true,
		);
		assert.equal(
			(
				await request(valeHost, RoomEvents.LEAVE, {
					roomId: valeRoom.roomDetail.id,
				})
			).ok,
			true,
		);
	},
);

test(
	"Vale shares the Express server and rejects connections without a platform identity resolver",
	{ timeout: 5_000 },
	async (t) => {
		const { origin, newClient } = await startServer(t, {
			uiOrigin: "https://boardom.example",
		});
		const response = await fetch(origin);
		assert.equal(await response.text(), "Boardom");

		const deniedOrigin = await fetch(
			`${origin}/socket.io/?EIO=4&transport=polling`,
			{
				headers: { Origin: "https://another.example" },
			},
		);
		assert.equal(deniedOrigin.status, 403);
		await deniedOrigin.text();

		await assert.rejects(
			connect(
				newClient(`/${VALE_GAME_ID}`, {
					auth: {
						userId: "forged",
						displayName: "Forged",
						avatarId: "avatar_7",
					},
				}),
			),
			{ message: "UNAUTHORIZED" },
		);
	},
);

test(
	"Vale uses resolved member identity in isolated lobby, room, and match traffic",
	{ timeout: 5_000 },
	async (t) => {
		const members = new Map([
			[
				"host-ticket",
				{ userId: "host", displayName: "Host", avatarId: "avatar_4" },
			],
			["guest-ticket", { userId: "guest", displayName: "Guest" }],
			[
				"viewer-ticket",
				{ userId: "viewer", displayName: "Viewer", avatarId: "avatar_7" },
			],
		]);
		const { newClient } = await startServer(t, {
			resolveIdentity: (socket) => members.get(socket.handshake.auth.ticket),
		});
		const namespace = `/${VALE_GAME_ID}`;
		const root = await connect(newClient("/"));
		const rootEvents = [];
		root.onAny((event) => rootEvents.push(event));

		const host = await connect(
			newClient(namespace, {
				transports: ["websocket"],
				auth: { ticket: "host-ticket", userId: "forged", avatarId: "avatar_7" },
			}),
		);
		const guest = await connect(
			newClient(namespace, {
				transports: ["polling"],
				auth: { ticket: "guest-ticket" },
			}),
		);
		const viewer = await connect(
			newClient(namespace, { auth: { ticket: "viewer-ticket" } }),
		);
		const roomAdded = receive(guest, LobbyEvents.ROOM_ADDED);
		const created = await request(host, RoomEvents.CREATE, {
			name: "Vale room",
			maxPlayers: 2,
			allowSpectators: true,
		});
		assert.equal(created.ok, true);
		const { id: roomId, players } = created.roomDetail;
		assert.equal(created.roomDetail.reconnectGraceMs, RECONNECT_GRACE_MS);
		assert.deepEqual(players[0], {
			userId: "host",
			displayName: "Host",
			username: "Host",
			avatarId: "avatar_4",
			isConnected: true,
			isReady: true,
		});
		assert.equal((await roomAdded).id, roomId);

		const joined = await request(guest, RoomEvents.JOIN, { roomId });
		assert.equal(joined.roomDetail.players[1].avatarId, "avatar_1");
		const spectating = await request(viewer, RoomEvents.JOIN, { roomId });
		assert.deepEqual(spectating.roomDetail.spectators, [
			{
				userId: "viewer",
				displayName: "Viewer",
				username: "Viewer",
				avatarId: "avatar_7",
			},
		]);

		const roomUpdated = receive(host, RoomEvents.UPDATED);
		guest.emit(RoomEvents.READY);
		assert.equal((await roomUpdated).roomDetail.players[1].isReady, true);
		const guestState = receive(guest, GameEvents.STATE);
		host.emit(GameEvents.START);
		const started = await guestState;
		assert.equal(started.phase, "hunting");
		assert.deepEqual(
			started.players.map(({ avatarId }) => avatarId),
			["avatar_4", "avatar_1"],
		);

		const newHost = await connect(
			newClient(namespace, { auth: { ticket: "host-ticket" } }),
		);
		const replaced = receive(host, RoomEvents.REPLACED);
		const resumed = await request(newHost, RoomEvents.RESUME, { roomId });
		assert.equal(resumed.roomDetail.players[0].avatarId, "avatar_4");
		assert.deepEqual(await replaced, { roomId });
		const resumedState = receive(newHost, GameEvents.STATE);
		newHost.emit(GameEvents.REQUEST_STATE, { roomId });
		assert.equal((await resumedState).players[0].displayName, "Host");

		const reconnecting = receive(guest, RoomEvents.PLAYER_RECONNECTING);
		newHost.disconnect();
		assert.equal((await reconnecting).userId, "host");
		members.set("host-ticket", {
			userId: "host",
			displayName: "Updated Host",
			avatarId: "avatar_5",
		});
		await connect(newHost);
		const updatedState = receive(newHost, GameEvents.STATE);
		const guestRoomUpdate = receive(guest, RoomEvents.UPDATED);
		newHost.emit(GameEvents.REQUEST_STATE, { roomId });
		const game = await updatedState;
		assert.equal(game.phase, "hunting");
		assert.equal(game.players[0].displayName, "Host");
		assert.equal(game.players[0].avatarId, "avatar_5");
		const { players: updatedPlayers } = (await guestRoomUpdate).roomDetail;
		assert.equal(updatedPlayers[0].displayName, "Host");
		assert.equal(updatedPlayers[0].avatarId, "avatar_5");
		assert.deepEqual(rootEvents, []);

		for (const member of [viewer, guest, newHost]) {
			assert.equal(
				(await request(member, RoomEvents.LEAVE, { roomId })).ok,
				true,
			);
		}
	},
);

test(
	"Boardom cookies issue single-use tickets and logout revokes that session across connections",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const user = { id: "host", displayName: "Host", avatarId: "avatar_4" };
		const first = createSession(user);
		const second = createSession(user);
		const noName = createSession({ id: "new", displayName: null });
		const uiOrigin = "https://boardom.example";
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
			uiOrigin,
		});
		const namespace = `/${VALE_GAME_ID}`;

		assert.equal((await postAuth(origin, "socket-ticket")).status, 401);
		assert.equal(
			(await postAuth(origin, "socket-ticket", noName.cookie)).status,
			401,
		);
		assert.equal(
			(
				await postAuth(origin, "socket-ticket", first.cookie, {
					headers: { Origin: "https://another.example" },
				})
			).status,
			403,
		);

		const ticket = await getTicket(origin, first);
		const socket = await connect(
			newClient(namespace, {
				transports: ["websocket"],
				extraHeaders: { Origin: uiOrigin },
				auth: { ticket, userId: "forged", avatarId: "avatar_7" },
			}),
		);
		await assert.rejects(connect(newClient(namespace, { auth: { ticket } })), {
			message: "UNAUTHORIZED",
		});
		const { roomDetail } = await request(socket, RoomEvents.CREATE, {
			name: "Host room",
		});
		assert.equal(roomDetail.players[0].avatarId, "avatar_4");

		const sameSession = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, first) },
			}),
		);
		const unusedTicket = await getTicket(origin, first);
		const disconnected = [
			receive(socket, "disconnect"),
			receive(sameSession, "disconnect"),
		];
		assert.equal((await postAuth(origin, "logout", first.cookie)).status, 204);
		assert.deepEqual(await Promise.all(disconnected), [
			"io server disconnect",
			"io server disconnect",
		]);
		assert.equal(
			(await postAuth(origin, "socket-ticket", first.cookie)).status,
			401,
		);
		await assert.rejects(
			connect(newClient(namespace, { auth: { ticket: unusedTicket } })),
			{ message: "UNAUTHORIZED" },
		);

		user.avatarId = "avatar_5";
		let ticketRequests = 0;
		const reconnected = await connect(
			newClient(namespace, {
				auth(send) {
					ticketRequests++;
					void getTicket(origin, second).then(
						(fresh) => send({ ticket: fresh }),
						() => send({}),
					);
				},
			}),
		);
		const resumed = await request(reconnected, RoomEvents.RESUME, {
			roomId: roomDetail.id,
		});
		assert.equal(resumed.roomDetail.players[0].displayName, "Host");
		assert.equal(resumed.roomDetail.players[0].avatarId, "avatar_5");
		reconnected.disconnect();
		await connect(reconnected);
		assert.equal(ticketRequests, 2);
		assert.ok(
			(await request(reconnected, RoomEvents.RESUME, { roomId: roomDetail.id }))
				.ok,
		);
		assert.ok(
			(await request(reconnected, RoomEvents.LEAVE, { roomId: roomDetail.id }))
				.ok,
		);
	},
);

test(
	"expired tickets are rejected and established sockets close when their account session expires",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const account = createSession({ id: "player", displayName: "Player" });
		let offset = 0;
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess({ now: () => Date.now() + offset }),
		});
		const namespace = `/${VALE_GAME_ID}`;
		const ticket = await getTicket(origin, account);
		offset = 31_000;
		await assert.rejects(connect(newClient(namespace, { auth: { ticket } })), {
			message: "UNAUTHORIZED",
		});

		const expiresAt = new Date(Date.now() + 60_000);
		const expiring = createSession(
			{ id: "expiring", displayName: "Expiring" },
			expiresAt,
		);
		const shortTicket = await getTicket(origin, expiring);
		expiresAt.setTime(Date.now() + offset + 800);
		const socket = await connect(
			newClient(namespace, { auth: { ticket: shortTicket } }),
		);
		assert.equal(await receive(socket, "disconnect"), "io server disconnect");
		assert.equal(
			(await postAuth(origin, "socket-ticket", expiring.cookie)).status,
			401,
		);
	},
);

test(
	"room entry honors remote leases and refreshes older lobby identities",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const host = { id: "name-host", displayName: "Host" };
		const viewer = { id: "name-viewer", displayName: "Viewer" };
		const spectator = { id: "name-spectator", displayName: "Spectator" };
		const users = new Map(
			[host, viewer, spectator].map((user) => [user.id, user]),
		);
		const memberships = new Map();
		const hostAccount = createSession(host);
		const otherHostSession = createSession(host);
		const viewerAccount = createSession(viewer);
		const spectatorAccount = createSession(spectator);
		t.mock.method(User, "exists", ({ _id }) =>
			typeof _id === "string"
				? Promise.resolve(users.has(_id))
				: { collation: async () => null },
		);
		t.mock.method(User, "findOneAndUpdate", ({ _id, $expr }, update) => {
			const user = users.get(_id);
			if (update.$addToSet)
				return {
					lean: async () => {
						const previous = user.avatarUnlocks ?? [];
						user.avatarUnlocks = [
							...new Set([
								...previous,
								...update.$addToSet.avatarUnlocks.$each,
							]),
						];
						return { avatarUnlocks: previous };
					},
				};
			assert.deepEqual($expr, outsideRoomFilter.$expr);
			const now = Date.now();
			if (memberships.get(_id)?.expiresAt > now) return null;
			if (Array.isArray(update)) {
				const { token, expiresAt } = update[0].$set.roomMembership;
				const [clock, duration] = expiresAt.$add;
				assert.equal(clock, "$$NOW");
				memberships.set(_id, { token, expiresAt: now + duration });
				return { ...user };
			}
			return Object.assign(user, update.$set);
		});
		t.mock.method(
			User,
			"updateOne",
			async ({ _id, "roomMembership.token": token }, { $unset }) => {
				assert.equal($unset.roomMembership, 1);
				if (memberships.get(_id)?.token === token) memberships.delete(_id);
			},
		);
		t.mock.method(User, "findByIdAndUpdate", async (_id, { $set }) =>
			Object.assign(host, $set),
		);
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
			acquireMembership: acquireRoomMembership,
		});
		const profileWorker = await startServer(t, {});
		const namespace = `/${VALE_GAME_ID}`;
		const hostSocket = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, hostAccount) },
			}),
		);
		const viewerSocket = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, viewerAccount) },
			}),
		);

		function edit(account, changes, workerOrigin = profileWorker.origin) {
			return postAuth(workerOrigin, "profile", account.cookie, {
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(changes),
			});
		}

		memberships.set(host.id, {
			token: "room-on-another-worker",
			expiresAt: Date.now() + 90_000,
		});
		const remoteRename = await edit(otherHostSession, {
			displayName: "New Name",
		});
		assert.equal(remoteRename.status, 409);
		assert.deepEqual(await remoteRename.json(), {
			error: "displayNameChangeUnavailable",
		});
		const remoteRoom = await request(hostSocket, RoomEvents.CREATE, {
			name: "Remote membership check",
		});
		assert.equal(remoteRoom.code, "ROOM_MEMBERSHIP_UNAVAILABLE");
		memberships.get(host.id).expiresAt = Date.now() - 1;

		const {
			roomDetail: { id: roomId },
		} = await request(hostSocket, RoomEvents.CREATE, {
			name: "Display names",
			maxPlayers: 2,
			allowSpectators: true,
		});
		assert.deepEqual(host.avatarUnlocks, [achievementAvatar.createRoom]);
		assert.ok((await request(viewerSocket, RoomEvents.JOIN, { roomId })).ok);
		const spectatorSocket = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, spectatorAccount) },
			}),
		);
		const joined = await request(spectatorSocket, RoomEvents.JOIN, { roomId });
		assert.equal(joined.roomDetail.spectators[0].userId, spectator.id);

		for (const account of [otherHostSession, viewerAccount, spectatorAccount]) {
			const response = await edit(account, { displayName: "New Name" });
			assert.equal(response.status, 409);
			assert.deepEqual(await response.json(), {
				error: "displayNameChangeUnavailable",
			});
		}
		const avatarUpdated = receive(viewerSocket, RoomEvents.UPDATED);
		const avatar = await edit(
			otherHostSession,
			{ avatarId: "avatar_5" },
			origin,
		);
		assert.equal(avatar.status, 200);
		assert.equal((await avatar.json()).user.avatarId, "avatar_5");
		assert.equal(
			(await avatarUpdated).roomDetail.players.find(
				({ userId }) => userId === host.id,
			).avatarId,
			"avatar_5",
		);

		const reconnecting = receive(viewerSocket, RoomEvents.PLAYER_RECONNECTING);
		hostSocket.disconnect();
		await reconnecting;
		const duringReconnect = await edit(otherHostSession, {
			displayName: "New Name",
		});
		assert.equal(duringReconnect.status, 409);
		assert.deepEqual(await duringReconnect.json(), {
			error: "displayNameChangeUnavailable",
		});
		assert.equal(host.displayName, "Host");

		hostSocket.auth = { ticket: await getTicket(origin, hostAccount) };
		await connect(hostSocket);
		assert.ok((await request(hostSocket, RoomEvents.RESUME, { roomId })).ok);
		assert.ok((await request(hostSocket, RoomEvents.LEAVE, { roomId })).ok);

		const renamed = await edit(otherHostSession, { displayName: "New Name" });
		assert.equal(renamed.status, 200);
		assert.equal((await renamed.json()).user.displayName, "New Name");
		const rejoined = await request(hostSocket, RoomEvents.JOIN, { roomId });
		assert.equal(
			rejoined.roomDetail.players.find(({ userId }) => userId === host.id)
				.displayName,
			"New Name",
		);
		assert.ok((await request(hostSocket, RoomEvents.LEAVE, { roomId })).ok);
		assert.ok(
			(await request(spectatorSocket, RoomEvents.LEAVE, { roomId })).ok,
		);
		assert.ok((await request(viewerSocket, RoomEvents.LEAVE, { roomId })).ok);
	},
);

test(
	"leaving an active match saves committed standings and shares them with both players",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const hostAccount = createSession({ id: "host", displayName: "Host" });
		const guestAccount = createSession({ id: "guest", displayName: "Guest" });
		const spectatorAccount = createSession({
			id: "spectator",
			displayName: "Spectator",
		});
		const saved = [];
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
			saveMatch: async (match) => {
				saved.push(match);
			},
		});
		const namespace = `/${VALE_GAME_ID}`;
		const host = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, hostAccount) },
			}),
		);
		const guest = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, guestAccount) },
			}),
		);
		const spectator = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, spectatorAccount) },
			}),
		);
		const {
			roomDetail: { id: roomId },
		} = await request(host, RoomEvents.CREATE, {
			name: "Interrupted match",
			maxPlayers: 2,
			allowSpectators: true,
		});
		assert.ok((await request(guest, RoomEvents.JOIN, { roomId })).ok);
		assert.ok((await request(spectator, RoomEvents.JOIN, { roomId })).ok);
		const room = getRoom(roomId);
		room.status = "in-progress";
		const game = createGame(roomId, room.players);
		game.players[0].score = 27;
		game.players[0].area = [1, 5];
		game.players[0].hand = [7];
		game.players[1].score = 31;
		game.players[1].area = [8];
		const { draft } = beginTransaction(game, "host");
		draft.players[0].score = 40;
		draft.players[0].area.push(7);

		const spectatorLeft = await request(spectator, RoomEvents.LEAVE, {
			roomId,
		});
		assert.equal(spectatorLeft.finalStandings, undefined);
		assert.equal(getGame(roomId), game);
		assert.equal(saved.length, 0);

		const guestResult = receive(guest, GameEvents.ENDED);
		const hostResult = await request(host, RoomEvents.LEAVE, { roomId });
		assert.ok(hostResult.ok);
		assert.deepEqual(
			hostResult.finalStandings,
			(await guestResult).finalStandings,
		);
		assert.deepEqual(
			hostResult.finalStandings.map(({ status, details }) => [
				status,
				details.score,
				details.summonedCardIds,
			]),
			[
				["forfeited", 27, [1, 5]],
				["abandoned", 31, [8]],
			],
		);
		assert.ok(
			hostResult.finalStandings.every(
				(standing) => !("rank" in standing) && !("userId" in standing),
			),
		);
		assert.equal(saved.length, 1);
		assert.equal(saved[0]._id, game.matchId);
		assert.deepEqual(
			saved[0].players.map(({ userId, status }) => [userId, status]),
			[
				["host", "forfeited"],
				["guest", "abandoned"],
			],
		);
		assert.equal(getGame(roomId), null);
		assert.equal(getTransaction(roomId), undefined);
		assert.equal(room.status, "waiting");
		assert.ok((await request(guest, RoomEvents.LEAVE, { roomId })).ok);
		assert.equal(saved.length, 1);
	},
);

test("room peers and accepted friends can view match history while pending friends and outsiders cannot", async (t) => {
	const createSession = testAccounts(t);
	const viewer = {
		id: new mongoose.Types.ObjectId().toHexString(),
		displayName: "Viewer",
	};
	const target = {
		id: new mongoose.Types.ObjectId().toHexString(),
		displayName: "Target",
		avatarId: "avatar_3",
	};
	const viewerAccount = createSession(viewer);
	const targetAccount = createSession(target);
	const outsiderAccount = createSession({
		id: new mongoose.Types.ObjectId().toHexString(),
	});
	const identities = new Map(
		[viewer, target].map((user) => [user.id, { ...user, userId: user.id }]),
	);
	const publicAccount = {
		provider: "Boardom",
		username: "target123",
		email: "private@example.com",
	};
	t.mock.method(User, "findById", (id, projection) => {
		assert.equal(id.toHexString(), target.id);
		if (projection.displayName) {
			assert.deepEqual(projection, { displayName: 1, avatarId: 1 });
			return {
				lean: async () => ({
					_id: id,
					displayName: target.displayName,
					avatarId: target.avatarId,
				}),
			};
		}
		assert.deepEqual(projection, { username: 1, provider: 1 });
		return { lean: async () => publicAccount };
	});
	const requestId = new mongoose.Types.ObjectId();
	const pairKey = [viewer.id, target.id].sort().join(":");
	let relationship;
	t.mock.method(User, "find", (filter, projection) => {
		if (filter.displayName) {
			assert.equal(filter.displayName, "tArGeT");
			assert.deepEqual(projection, { _id: 1 });
			return {
				collation: (collation) => {
					assert.equal(collation.strength, 2);
					return {
						limit: () => ({
							lean: async () => [
								{ _id: new mongoose.Types.ObjectId(target.id) },
							],
						}),
					};
				},
			};
		}
		assert.deepEqual(projection, {
			displayName: 1,
			avatarId: 1,
			appearOffline: 1,
		});
		return {
			lean: async () =>
				[viewer, target]
					.filter(({ id }) =>
						filter._id.$in.some((peer) => String(peer) === id),
					)
					.map(({ id, displayName, avatarId }) => ({
						_id: new mongoose.Types.ObjectId(id),
						displayName,
						avatarId,
					})),
		};
	});
	t.mock.method(User, "updateMany", async (_filter, update, { session }) => {
		assert.ok(session);
		assert.deepEqual(update, { $inc: { friendshipRevision: 1 } });
		return { matchedCount: 2 };
	});
	const otherFriendCounts = new Map([
		[viewer.id, 49],
		[target.id, 49],
	]);
	const awardAvatar = t.mock.method(
		User,
		"findOneAndUpdate",
		({ _id }, { $addToSet }, { session }) => {
			assert.ok(session);
			assert.equal(String(_id), viewer.id);
			assert.deepEqual($addToSet.avatarUnlocks.$each, [
				achievementAvatar.have10Friends,
			]);
			return { lean: async () => ({ avatarUnlocks: [] }) };
		},
	);
	t.mock.method(
		Friendship,
		"countDocuments",
		({ members, accepted, removedAt }) => ({
			limit: (limit) => ({
				session: async (session) => {
					assert.ok(session);
					assert.equal(limit, 50);
					assert.equal(accepted, true);
					assert.equal(removedAt, null);
					const current =
						relationship?.accepted &&
						relationship.members.some((id) => id.equals(members))
							? 1
							: 0;
					return Math.min(
						limit,
						otherFriendCounts.get(String(members)) + current,
					);
				},
			}),
		}),
	);
	t.mock.method(Friendship, "findOne", (filter) => ({
		select() {
			return this;
		},
		session() {
			return this;
		},
		lean: async () => {
			if (
				!relationship ||
				(filter.accepted !== undefined &&
					filter.accepted !== relationship.accepted)
			)
				return null;
			return filter.pairKey === pairKey || matchesRequest(filter)
				? relationship
				: null;
		},
	}));
	t.mock.method(Friendship, "create", async ([data], { session }) => {
		assert.ok(session);
		assert.equal(data.pairKey, pairKey);
		relationship = {
			...data,
			_id: requestId,
			members: data.members.map((id) => new mongoose.Types.ObjectId(id)),
			createdAt: new Date(),
			requesterId: new mongoose.Types.ObjectId(data.requesterId),
			accepted: false,
		};
		return [relationship];
	});
	t.mock.method(Friendship, "find", ({ members }) => ({
		sort: () => ({
			lean: async () =>
				!relationship?.removedAt &&
				relationship?.members.some((id) => id.equals(members))
					? [relationship]
					: [],
		}),
	}));
	function matchesRequest(filter) {
		if (
			!filter.$or ||
			relationship.removedAt ||
			String(filter.members) !== target.id ||
			String(filter.members) === String(relationship.requesterId)
		)
			return false;
		if (relationship.requestId)
			return filter.$or[0].requestId.$in.some((id) =>
				id.equals(relationship.requestId),
			);
		return filter.$or[1]._id.$in.some((id) => id.equals(relationship._id));
	}
	t.mock.method(
		Friendship,
		"findOneAndUpdate",
		(filter, { $set, $currentDate }, options) => ({
			lean: async () => {
				if (!relationship || filter.accepted !== relationship.accepted)
					return null;
				if (filter.pairKey) {
					assert.ok(options.session);
					if (filter.pairKey !== pairKey) return null;
				} else if (
					!matchesRequest(filter) ||
					String(filter.members) !== target.id
				)
					return null;
				Object.assign(relationship, $set);
				if ($currentDate?.removedAt) relationship.removedAt = new Date();
				return relationship;
			},
		}),
	);
	t.mock.method(
		Friendship,
		"updateOne",
		async ({ _id }, { $set, $unset }, { session }) => {
			assert.ok(session);
			assert.ok(_id.equals(requestId));
			Object.assign(relationship, $set);
			if ($set.requesterId)
				relationship.requesterId = new mongoose.Types.ObjectId(
					$set.requesterId,
				);
			for (const key of Object.keys($unset ?? {})) delete relationship[key];
		},
	);
	t.mock.method(FriendRoomRequest, "find", () => ({
		sort: () => ({ lean: async () => [] }),
	}));
	const removeGrants = t.mock.method(
		FriendRoomRequest,
		"deleteMany",
		async ({ friendshipId }, { session }) => {
			assert.ok(session);
			assert.ok(friendshipId.equals(requestId));
		},
	);
	t.mock.method(Friendship, "exists", async (filter) => {
		if (!relationship?.accepted || filter.accepted !== true) return null;
		return filter.pairKey === pairKey ||
			filter._id?.equals(requestId) ||
			matchesRequest(filter)
			? { _id: requestId }
			: null;
	});
	const savedMessage = {
		_id: new mongoose.Types.ObjectId(),
		text: "Earlier message",
		senderId: target.id,
		sequence: 1,
		sentAt: new Date(),
	};
	t.mock.method(DirectMessage, "find", ({ friendshipId }) => ({
		sort: () => ({
			limit: () => ({
				lean: async () =>
					friendshipId.equals(requestId) ? [savedMessage] : [],
			}),
		}),
	}));

	const matchId = randomUUID();
	const gameId = VALE_GAME_ID;
	const completedAt = new Date("2026-01-01T00:00:00Z");
	const standing = {
		userId: target.id,
		displayName: target.displayName,
		rank: 1,
		details: { score: 65 },
	};
	const viewerStanding = {
		userId: viewer.id,
		displayName: target.displayName,
		rank: 2,
		details: { score: 30 },
	};
	t.mock.method(CompletedMatch, "find", (filter, projection) => {
		assert.equal(filter["players.userId"].toHexString(), target.id);
		assert.equal(projection.players.$elemMatch.userId.toHexString(), target.id);
		return {
			sort: () => ({
				limit: () => ({
					lean: async () => [
						{ _id: matchId, gameId, completedAt, players: [standing] },
					],
				}),
			}),
		};
	});
	t.mock.method(CompletedMatch, "aggregate", async (pipeline) => {
		assert.equal(pipeline[3].$match["players.userId"].toHexString(), target.id);
		return [
			{ totals: [{ gamesPlayed: 1 }], ranks: [{ rank: 1, gamesPlayed: 1 }] },
		];
	});
	t.mock.method(
		CompletedMatch,
		"findOne",
		({ _id, "players.userId": userId }) => ({
			lean: async () =>
				_id === matchId && userId.toString() === target.id
					? { gameId, resultVersion: 1, players: [standing, viewerStanding] }
					: null,
		}),
	);

	const updates = [];
	const { origin, newClient } = await startServer(t, {
		friendsRealtime: {
			online: () => false,
			notify: (ids, event = { kind: "list" }) =>
				updates.push({ ids: ids.map(String), event }),
		},
		resolveIdentity: (socket) => identities.get(socket.handshake.auth.userId),
	});
	const namespace = `/${gameId}`;
	const viewerSocket = await connect(
		newClient(namespace, { auth: { userId: viewer.id } }),
	);
	const targetSocket = await connect(
		newClient(namespace, { auth: { userId: target.id } }),
	);
	const { roomDetail } = await request(viewerSocket, RoomEvents.CREATE, {
		name: "Profiles",
	});
	assert.ok(
		(await request(targetSocket, RoomEvents.JOIN, { roomId: roomDetail.id }))
			.ok,
	);

	const get = (path, account) =>
		fetch(`${origin}/api/auth/${path}`, {
			headers: account ? { Cookie: account.cookie } : {},
		});
	const profilePath = `players/${target.id}`;
	const listPath = `match-history?player=${target.id}&game=${gameId}`;
	const detailPath = `match-history/${matchId}?player=${target.id}`;
	for (const path of [profilePath, listPath, detailPath]) {
		assert.equal((await get(path)).status, 401);
		assert.equal((await get(path, outsiderAccount)).status, 404);
	}
	assert.equal(
		(await get("match-history?player=invalid", viewerAccount)).status,
		404,
	);

	const identity = {
		userId: target.id,
		displayName: target.displayName,
		avatarId: target.avatarId,
	};
	assert.deepEqual(await (await get(profilePath, viewerAccount)).json(), {
		...identity,
		username: "target123",
	});
	Object.assign(publicAccount, {
		provider: "Google",
		username: "Private Google identity",
	});
	assert.deepEqual(await (await get(profilePath, viewerAccount)).json(), {
		...identity,
		username: null,
	});
	assert.deepEqual(await (await get(listPath, viewerAccount)).json(), {
		player: identity,
		stats: { gamesPlayed: 1, ranks: [{ rank: 1, gamesPlayed: 1 }] },
		matches: [
			{ id: matchId, gameId, completedAt: completedAt.toISOString(), rank: 1 },
		],
	});
	assert.deepEqual(await (await get(detailPath, viewerAccount)).json(), {
		gameId,
		resultVersion: 1,
		players: [
			{
				displayName: target.displayName,
				rank: 1,
				details: { score: 65 },
				isHistoryPlayer: true,
			},
			{ displayName: target.displayName, rank: 2, details: { score: 30 } },
		],
	});
	assert.equal(
		(await get(`match-history/${matchId}`, viewerAccount)).status,
		404,
	);

	const post = (endpoint, account, payload) =>
		postAuth(origin, endpoint, account.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
	async function expectLimit(handler, account, body, error) {
		await handler(
			{
				headers: { cookie: account.cookie },
				params: { requestId: String(requestId) },
				body,
			},
			{
				locals: {},
				status(code) {
					assert.equal(code, 409);
					return this;
				},
				json(result) {
					assert.deepEqual(result, { error });
				},
			},
		);
	}
	otherFriendCounts.set(viewer.id, 51);
	await expectLimit(
		sendFriendRequest,
		viewerAccount,
		{ userId: target.id },
		"friendLimitReached",
	);
	otherFriendCounts.set(viewer.id, 49);
	otherFriendCounts.set(target.id, 50);
	await expectLimit(
		sendFriendRequest,
		viewerAccount,
		{ displayName: "tArGeT" },
		"otherFriendLimitReached",
	);
	otherFriendCounts.set(target.id, 49);
	assert.deepEqual(
		await (
			await post("friends/requests", viewerAccount, { userId: target.id })
		).json(),
		{ status: "sent" },
	);
	assert.deepEqual(
		await (
			await post("friends/requests", viewerAccount, { displayName: "tArGeT" })
		).json(),
		{ status: "pending" },
	);
	assert.deepEqual(
		(await (await get("friends", viewerAccount)).json()).outgoing,
		[target.id],
	);
	assert.equal(
		(await (await get("friends", targetAccount)).json()).incoming[0].id,
		requestId.toString(),
	);
	assert.ok(
		(await request(targetSocket, RoomEvents.LEAVE, { roomId: roomDetail.id }))
			.ok,
	);
	assert.equal((await get(profilePath, viewerAccount)).status, 404);
	assert.equal((await get(listPath, viewerAccount)).status, 404);
	assert.equal((await get(detailPath, viewerAccount)).status, 404);
	const acceptPath = `friends/requests/${requestId}`;
	assert.equal(
		(await post(acceptPath, viewerAccount, { accepted: true })).status,
		404,
	);
	assert.equal(
		(await post(acceptPath, outsiderAccount, { accepted: true })).status,
		404,
	);
	otherFriendCounts.set(target.id, 50);
	await expectLimit(
		respondToFriendRequest,
		targetAccount,
		{ accepted: true },
		"friendLimitReached",
	);
	otherFriendCounts.set(target.id, 49);
	otherFriendCounts.set(viewer.id, 50);
	await expectLimit(
		respondToFriendRequest,
		targetAccount,
		{ accepted: true },
		"otherFriendLimitReached",
	);
	otherFriendCounts.set(viewer.id, 9);
	otherFriendCounts.set(target.id, 8);
	assert.equal(
		(await post(acceptPath, targetAccount, { accepted: true })).status,
		204,
	);
	assert.equal(
		(await post(acceptPath, targetAccount, { accepted: true })).status,
		204,
	);
	assert.equal(awardAvatar.mock.callCount(), 1);
	assert.deepEqual(await (await get("friends", viewerAccount)).json(), {
		friends: [{ ...identity, status: "offline", unread: 0 }],
		incoming: [],
		outgoing: [],
		roomRequests: [],
		pendingRoomRequests: [],
		appearOffline: false,
	});
	assert.deepEqual(
		(await (await get(listPath, viewerAccount)).json()).player,
		identity,
	);
	assert.equal((await get(detailPath, viewerAccount)).status, 200);
	assert.equal((await get(detailPath, outsiderAccount)).status, 404);
	assert.equal((await get(profilePath, viewerAccount)).status, 404);
	updates.length = 0;
	assert.equal(
		(await post(`friends/${target.id}/remove`, outsiderAccount, {})).status,
		204,
	);
	assert.equal((await get(listPath, viewerAccount)).status, 200);
	assert.equal(
		(await post(`friends/${viewer.id}/remove`, targetAccount, {})).status,
		204,
	);
	assert.equal(
		(await post(`friends/${viewer.id}/remove`, targetAccount, {})).status,
		204,
	);
	assert.deepEqual(updates, [
		{ ids: [viewer.id, target.id], event: { kind: "list" } },
	]);
	assert.equal(removeGrants.mock.callCount(), 1);
	for (const account of [viewerAccount, targetAccount]) {
		const snapshot = await (await get("friends", account)).json();
		assert.deepEqual(snapshot.friends, []);
		assert.deepEqual(snapshot.incoming, []);
		assert.deepEqual(snapshot.outgoing, []);
	}
	assert.equal((await get(listPath, viewerAccount)).status, 404);
	assert.equal((await get(detailPath, viewerAccount)).status, 404);
	const dmPath = `friends/${target.id}/messages`;
	assert.equal((await get(dmPath, viewerAccount)).status, 404);
	assert.deepEqual(
		await (
			await post("friends/requests", viewerAccount, { displayName: "tArGeT" })
		).json(),
		{ status: "sent" },
	);
	const newId = (await (await get("friends", targetAccount)).json()).incoming[0]
		.id;
	assert.notEqual(newId, requestId.toString());
	assert.equal(
		(await post(acceptPath, targetAccount, { accepted: true })).status,
		404,
	);
	assert.equal(
		(await post(`friends/requests/${newId}`, targetAccount, { accepted: true }))
			.status,
		204,
	);
	assert.equal(
		(await (await get(dmPath, viewerAccount)).json()).messages[0].text,
		savedMessage.text,
	);
	assert.ok(
		(await request(viewerSocket, RoomEvents.LEAVE, { roomId: roomDetail.id }))
			.ok,
	);
});

test("friend DMs persist ordered history, deduplicate retries, and keep unread positions scoped to the reader", async (t) => {
	const createSession = testAccounts(t);
	const sender = new mongoose.Types.ObjectId();
	const recipient = new mongoose.Types.ObjectId();
	const outsider = new mongoose.Types.ObjectId();
	const senderSession = createSession({ id: String(sender) });
	const recipientSession = createSession({ id: String(recipient) });
	const outsiderSession = createSession({ id: String(outsider) });
	const pair = {
		_id: new mongoose.Types.ObjectId(),
		messageSequence: 0,
		unread: {},
		readThrough: {},
	};
	const pairKey = [sender, recipient].map(String).sort().join(":");
	const messages = [];
	const accepted = (filter) => filter.accepted && filter.pairKey === pairKey;
	t.mock.method(Friendship, "findOne", (filter) => ({
		session() {
			return this;
		},
		select() {
			return this;
		},
		lean: async () => (accepted(filter) ? pair : null),
	}));
	t.mock.method(
		Friendship,
		"exists",
		async ({ _id, accepted }) => accepted && pair._id.equals(_id),
	);
	t.mock.method(
		Friendship,
		"findOneAndUpdate",
		(filter, update, { session }) => ({
			lean: async () => {
				assert.ok(session);
				assert.deepEqual(filter, { _id: pair._id, accepted: true });
				const { messageSequence, ...increment } = update.$inc;
				pair.messageSequence += messageSequence;
				const [key] = Object.keys(increment);
				const id = key.split(".")[1];
				pair.unread[id] = (pair.unread[id] ?? 0) + increment[key];
				pair.lastMessageAt = new Date();
				return pair;
			},
		}),
	);
	t.mock.method(
		Friendship,
		"updateOne",
		async (filter, { $max, $set }, { session }) => {
			assert.ok(session);
			assert.ok(pair._id.equals(filter._id));
			for (const [key, value] of Object.entries({ ...$max, ...$set })) {
				const [field, id] = key.split(".");
				pair[field][id] = value;
			}
		},
	);
	t.mock.method(DirectMessage, "findOne", (filter) => ({
		session: () => ({
			lean: async () =>
				messages.find(
					({ friendshipId, senderId, clientId }) =>
						friendshipId.equals(filter.friendshipId) &&
						String(senderId) === String(filter.senderId) &&
						clientId === filter.clientId,
				),
		}),
	}));
	t.mock.method(DirectMessage, "create", async ([data], { session }) => {
		assert.ok(session);
		const message = { ...data, _id: new mongoose.Types.ObjectId() };
		messages.push(message);
		return [message];
	});
	t.mock.method(DirectMessage, "find", (filter) => ({
		sort: () => ({
			limit: (limit) => ({
				lean: async () =>
					messages
						.filter(
							(message) =>
								message.friendshipId.equals(filter.friendshipId) &&
								message.sequence < (filter.sequence?.$lt ?? Infinity),
						)
						.toReversed()
						.slice(0, limit),
			}),
		}),
	}));
	t.mock.method(DirectMessage, "countDocuments", (filter) => ({
		session: async () =>
			messages.filter(
				({ recipientId, sequence }) =>
					recipientId.equals(filter.recipientId) &&
					sequence > filter.sequence.$gt,
			).length,
	}));
	const { origin } = await startServer(t, {});
	const get = (account, friendId, query = "") =>
		fetch(`${origin}/api/auth/friends/${friendId}/messages${query}`, {
			headers: { Cookie: account.cookie },
		});
	const post = (account, friendId, data, read = "") =>
		postAuth(origin, `friends/${friendId}/messages${read}`, account.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data),
		});
	const input = { text: "Hello", clientId: "send-1" };
	assert.equal((await post(outsiderSession, recipient, input)).status, 404);
	assert.equal((await get(outsiderSession, recipient)).status, 404);
	const first = await (await post(senderSession, recipient, input)).json();
	assert.deepEqual(
		await (await post(senderSession, recipient, input)).json(),
		first,
	);
	assert.equal(
		(await post(senderSession, recipient, { ...input, text: "Edited" })).status,
		409,
	);
	assert.equal(messages.length, 1);
	const second = await (
		await post(senderSession, recipient, { text: "Again", clientId: "send-2" })
	).json();
	assert.deepEqual(
		(await (await get(recipientSession, sender)).json()).messages,
		[first, second],
	);
	assert.deepEqual(
		(await (await get(recipientSession, sender, "?before=2")).json()).messages,
		[first],
	);
	assert.equal((await get(recipientSession, sender, "?before=0")).status, 400);
	assert.equal(pair.unread[String(recipient)], 2);
	assert.equal(
		(await post(senderSession, recipient, { through: 1 }, "/read")).status,
		204,
	);
	assert.equal(pair.unread[String(recipient)], 2);
	assert.equal(
		(await post(recipientSession, sender, { through: 1 }, "/read")).status,
		204,
	);
	assert.equal(pair.unread[String(recipient)], 1);
	assert.equal(
		(await post(recipientSession, sender, { through: 2 }, "/read")).status,
		204,
	);
	assert.equal(
		(await post(recipientSession, sender, { through: 1 }, "/read")).status,
		204,
	);
	assert.equal(pair.unread[String(recipient)], 0);
	assert.equal(pair.readThrough[String(recipient)], 2);
});

test("friend room approvals bind private admission to the requested user and recheck room settings", async (t) => {
	const createSession = testAccounts(t);
	const [owner, guest, other] = Array.from({ length: 3 }, () =>
		new mongoose.Types.ObjectId().toString(),
	);
	const ownerSession = createSession({ id: owner });
	const guestSession = createSession({ id: guest });
	const otherSession = createSession({ id: other });
	const pair = { _id: new mongoose.Types.ObjectId() };
	const pairKey = [owner, guest].sort().join(":");
	let hidden = false;
	let record;
	t.mock.method(User, "exists", () => ({ session: async () => hidden }));
	t.mock.method(Friendship, "findOneAndUpdate", (filter) => ({
		lean: async () => (filter.pairKey === pairKey ? pair : null),
	}));
	t.mock.method(
		Friendship,
		"exists",
		async ({ _id, accepted }) => accepted && pair._id.equals(_id),
	);
	t.mock.method(FriendRoomRequest, "findOne", (filter) => ({
		session() {
			return this;
		},
		lean: async () => {
			if (!record) return null;
			const valid = Object.entries(filter).every(([key, value]) =>
				key === "expiresAt"
					? record.expiresAt > value.$gt
					: String(record[key]) === String(value),
			);
			return valid ? { ...record } : null;
		},
	}));
	t.mock.method(FriendRoomRequest, "create", async ([data]) => {
		record = {
			...data,
			_id: new mongoose.Types.ObjectId(),
			joinerId: new mongoose.Types.ObjectId(data.joinerId),
			state: "pending",
		};
		return [record];
	});
	t.mock.method(FriendRoomRequest, "updateOne", async (_filter, { $set }) => {
		Object.assign(record, $set);
		return { modifiedCount: 1 };
	});
	t.mock.method(FriendRoomRequest, "deleteOne", async () => {
		record = null;
	});
	const { origin, newClient } = await startServer(t, {
		resolveIdentity: (socket) => ({
			userId: socket.handshake.auth.ticket,
			displayName: "Player",
		}),
	});
	const open = (ticket) =>
		connect(newClient(`/${VALE_GAME_ID}`, { auth: { ticket } }));
	const [host, joiner, outsider] = await Promise.all(
		[owner, guest, other].map(open),
	);
	const settings = {
		isPrivate: true,
		password: "Room password",
		allowSpectators: true,
		maxPlayers: 2,
	};
	const { roomDetail } = await request(host, RoomEvents.CREATE, {
		name: "Private room",
		...settings,
	});
	const roomId = roomDetail.id;
	const joinBody = { kind: "join", friendId: owner };
	const post = (account, suffix, data) =>
		postAuth(origin, `friends/room-requests${suffix}`, account.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data),
		});
	assert.equal(
		(await request(joiner, RoomEvents.JOIN, { roomId })).code,
		"WRONG_PASSWORD",
	);
	assert.deepEqual(friendPresence({ _id: owner }, null), {
		status: "waiting",
		gameId: VALE_GAME_ID,
		roomJoin: "available",
	});
	assert.deepEqual(friendPresence({ _id: owner, appearOffline: true }, null), {
		status: "offline",
	});
	hidden = true;
	assert.equal((await post(guestSession, "", joinBody)).status, 404);
	hidden = false;
	assert.equal((await post(otherSession, "", joinBody)).status, 404);
	const pending = await (await post(guestSession, "", joinBody)).json();
	const payload = { roomId, friendAdmissionId: pending.id };
	assert.equal(pending.state, "pending");
	assert.equal(
		(await request(joiner, RoomEvents.JOIN, payload)).code,
		"INVALID_INVITE",
	);
	assert.equal(
		(await post(guestSession, `/${pending.id}`, { accepted: true })).status,
		404,
	);
	assert.deepEqual(
		await (
			await post(ownerSession, `/${pending.id}`, { accepted: true })
		).json(),
		{},
	);
	assert.equal(
		(await request(outsider, RoomEvents.JOIN, payload)).code,
		"INVALID_INVITE",
	);
	const room = getRoom(roomId);
	room.status = "in-progress";
	room.allowSpectators = false;
	assert.equal(
		(await request(joiner, RoomEvents.JOIN, payload)).code,
		"ROOM_FULL",
	);
	room.allowSpectators = true;
	const joined = await request(joiner, RoomEvents.JOIN, payload);
	assert.ok(joined.ok);
	assert.equal(joined.roomDetail.spectators[0].userId, guest);
	await request(joiner, RoomEvents.LEAVE, { roomId });
	room.status = "waiting";
	const invitation = await (
		await post(ownerSession, "", { kind: "invite", friendId: guest })
	).json();
	const { admission } = await (
		await post(guestSession, `/${invitation.id}`, { accepted: true })
	).json();
	assert.deepEqual(admission, {
		id: invitation.id,
		gameId: VALE_GAME_ID,
		roomId,
	});
	const updated = receive(host, RoomEvents.UPDATED);
	host.emit(RoomEvents.UPDATE, {
		roomId,
		...settings,
		password: "Changed password",
	});
	await updated;
	assert.equal(
		(
			await request(joiner, RoomEvents.JOIN, {
				roomId,
				friendAdmissionId: admission.id,
			})
		).code,
		"INVALID_INVITE",
	);
	await request(host, RoomEvents.LEAVE, { roomId });
});

test(
	"friends socket presence is authenticated, shared across tabs, and only sent to accepted friends",
	{ timeout: 8_000 },
	async (t) => {
		const [viewer, friend, outsider] = Array.from(
			{ length: 3 },
			() => new mongoose.Types.ObjectId(),
		);
		const known = [viewer, friend, outsider].map(String);
		const accounts = testAccounts(t);
		const friendSession = accounts({ id: String(friend) });
		let hidden = false;
		t.mock.method(User, "findById", (id) => ({
			lean: async () => ({
				appearOffline: String(id) === String(friend) && hidden,
			}),
		}));
		t.mock.method(User, "updateOne", async (filter, { $set }) => {
			assert.equal(String(filter._id), String(friend));
			hidden = $set.appearOffline;
			return { modifiedCount: 1 };
		});
		t.mock.method(Friendship, "find", ({ members, accepted }) => ({
			lean: async () =>
				accepted && [viewer, friend].some((id) => id.equals(members))
					? [{ members: [viewer, friend] }]
					: [],
		}));
		const { origin, newClient, friendsRealtime } = await startServer(t, {
			enableFriends: true,
			resolveIdentity: ({ handshake }) =>
				known.includes(handshake.auth.ticket)
					? { userId: handshake.auth.ticket, displayName: "Account" }
					: null,
		});
		const open = (id) =>
			connect(newClient("/friends", { auth: { ticket: String(id) } }));
		await assert.rejects(open("unauthenticated"), { message: "UNAUTHORIZED" });
		const [observer, stranger] = await Promise.all([
			open(viewer),
			open(outsider),
		]);
		const strangerUpdates = [];
		stranger.on("friends:changed", (event) => strangerUpdates.push(event));
		const connected = receive(observer, "friends:changed");
		const firstTab = await open(friend);
		const secondTab = await open(friend);
		assert.deepEqual(await connected, { kind: "list" });
		firstTab.disconnect();
		assert.equal(friendsRealtime.online(friend), true);
		const disconnected = receive(observer, "friends:changed");
		secondTab.disconnect();
		assert.deepEqual(await disconnected, { kind: "list" });
		assert.deepEqual(friendPresence({ _id: friend }, friendsRealtime), {
			status: "offline",
		});
		const reconnected = receive(observer, "friends:changed");
		await open(friend);
		assert.deepEqual(await reconnected, { kind: "list" });
		assert.deepEqual(friendPresence({ _id: friend }, friendsRealtime), {
			status: "online",
		});
		const visibilityChanged = receive(observer, "friends:changed");
		const result = await postAuth(
			origin,
			"friends/visibility",
			friendSession.cookie,
			{
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ appearOffline: true }),
			},
		);
		assert.equal(result.status, 204);
		assert.deepEqual(await visibilityChanged, { kind: "list" });
		assert.deepEqual(
			friendPresence({ _id: friend, appearOffline: hidden }, friendsRealtime),
			{ status: "offline" },
		);
		assert.deepEqual(strangerUpdates, []);
	},
);

test("match history limits the latest results by game and applies the signed-in player’s outcomes", async (t) => {
	const createSession = testAccounts(t);
	const player = createSession({ id: "player" });
	const spectator = createSession({ id: "spectator" });
	const completedAt = new Date("2026-01-01T00:00:00Z");
	const players = [
		{
			userId: "other",
			displayName: "Other",
			rank: 1,
			details: { score: 50, summonedCardIds: [1] },
		},
		{
			userId: "player",
			displayName: "Player",
			rank: 2,
			details: { score: 40, summonedCardIds: [5] },
		},
	];
	const abandoned = [
		{
			userId: "other",
			displayName: "Other",
			status: "forfeited",
			details: { score: 5, summonedCardIds: [] },
		},
		{
			userId: "player",
			displayName: "Player",
			status: "abandoned",
			details: { score: 6, summonedCardIds: [5] },
		},
	];
	const forfeited = [
		{ ...abandoned[0], status: "abandoned" },
		{
			...abandoned[1],
			status: "forfeited",
			details: { score: 5, summonedCardIds: [5] },
		},
		{
			userId: "third",
			displayName: "Third",
			status: "abandoned",
			details: { score: 7, summonedCardIds: [] },
		},
	];
	const makeMatches = (gameId, count, offset) =>
		Array.from({ length: count }, (_, index) => ({
			_id: randomUUID(),
			gameId,
			completedAt: new Date(completedAt.getTime() + index * 2 + offset),
			players,
		}));
	const valeMatches = makeMatches(VALE_GAME_ID, 20, 0);
	const splendorMatches = makeMatches("splendor", 15, 1);
	for (const match of splendorMatches) {
		match.players = players.map((standing) => ({
			...standing,
			details: { prestigePoints: 12 },
		}));
	}
	splendorMatches[0].maxScore = 15;
	splendorMatches.at(-3).maxScore = 20;
	splendorMatches.at(-3).players[1].details.prestigePoints = 20;
	splendorMatches.at(-1).maxScore = 25;
	const codenamesMatches = makeMatches(CODENAMES_GAME_ID, 1, 40);
	const earlyPlayers = [
		{
			userId: "player",
			displayName: "Player",
			status: "abandoned",
			details: {
				team: "red",
				role: "spymaster",
				endReason: "aborted",
				remainingAgents: { red: 6, blue: 7 },
			},
		},
		{
			userId: "other",
			displayName: "Other",
			status: "abandoned",
			details: {
				team: "blue",
				role: "operative",
				endReason: "aborted",
				remainingAgents: { red: 6, blue: 7 },
			},
		},
	];
	codenamesMatches[0].players = earlyPlayers;
	const secretHitlerMatches = makeMatches(SECRET_HITLER_GAME_ID, 4, 42);
	for (const [index, role] of [
		"liberal",
		"fascist",
		"hitler",
		"liberal",
	].entries()) {
		secretHitlerMatches[index].players = [
			{ ...players[1], rank: index === 3 ? 2 : 1, details: { role } },
		];
	}
	const exactCard = developmentCards(1).find(
		({ bonus, prestigePoints }) => bonus === "diamond" && prestigePoints === 1,
	);
	const isabella = nobles.find(({ id }) => id === "isabella");
	const ambiguousCard = { tier: 1, bonus: "diamond", prestigePoints: 0 };
	const legacyDetails = {
		prestigePoints: 4,
		purchasedCards: [
			{ tier: 1, bonus: "diamond", prestigePoints: 1 },
			ambiguousCard,
		],
		claimedNobles: [
			{ prestigePoints: 3, requirements: { diamond: 4, onyx: 4 } },
		],
	};
	const fullDetails = {
		prestigePoints: 4,
		purchasedCards: [exactCard],
		claimedNobles: [isabella],
	};
	splendorMatches.at(-1).resultVersion = 2;
	splendorMatches.at(-1).players = [{ ...players[1], details: fullDetails }];
	splendorMatches.at(-2).players = [{ ...players[1], details: legacyDetails }];
	const matches = [
		...valeMatches,
		...splendorMatches,
		...codenamesMatches,
		...secretHitlerMatches,
	];
	valeMatches.at(-2).players = forfeited;
	valeMatches.at(-3).players = abandoned;

	function matchingHistory(filter) {
		return matches.filter(
			(match) =>
				(filter.gameId === undefined || match.gameId === filter.gameId) &&
				(filter.maxScore === undefined || match.maxScore === filter.maxScore) &&
				(!filter.$or ||
					filter.$or.some(
						({ maxScore }) => (match.maxScore ?? null) === maxScore,
					)),
		);
	}

	t.mock.method(CompletedMatch, "find", (filter, projection) => {
		assert.equal(filter["players.userId"], "player");
		assert.deepEqual(projection.players, { $elemMatch: { userId: "player" } });
		return {
			sort: (sort) => {
				assert.deepEqual(sort, { completedAt: -1, _id: -1 });
				return {
					limit: (limit) => {
						assert.equal(limit, 20);
						return {
							lean: async () =>
								matchingHistory(filter)
									.sort((a, b) => b.completedAt - a.completedAt)
									.slice(0, limit)
									.map((match) => ({
										...match,
										players: [
											match.players.find(
												({ userId }) => userId === filter["players.userId"],
											),
										],
									})),
						};
					},
				};
			},
		};
	});
	t.mock.method(CompletedMatch, "aggregate", async (pipeline) => {
		const filter = pipeline[0].$match;
		if (!filter.gameId) {
			assert.deepEqual(pipeline[2].$match, {
				"players.userId": "player",
				"players.status": { $ne: "abandoned" },
			});
			assert.deepEqual(pipeline[3].$group, {
				_id: "$gameId",
				gamesPlayed: { $sum: 1 },
			});
			assert.deepEqual(pipeline[4].$sort, { gamesPlayed: -1, _id: 1 });
			assert.deepEqual(pipeline[5].$group.gamesPlayed, {
				$sum: "$gamesPlayed",
			});
			assert.deepEqual(pipeline[6].$project.topGames, {
				$slice: ["$topGames", 10],
			});
			return [
				{
					gamesPlayed: 38,
					topGames: [
						{ gameId: VALE_GAME_ID, gamesPlayed: 19 },
						{ gameId: "splendor", gamesPlayed: 15 },
						{ gameId: SECRET_HITLER_GAME_ID, gamesPlayed: 4 },
					],
				},
			];
		}
		if (filter.gameId === CODENAMES_GAME_ID) {
			assert.deepEqual(pipeline[1], { $unwind: "$players" });
			assert.deepEqual(pipeline[2], {
				$match: {
					"players.userId": "player",
					"players.status": { $ne: "abandoned" },
				},
			});
			const stats = pipeline[3].$group;
			assert.deepEqual(stats.gamesPlayed, { $sum: 1 });
			assert.equal(stats.averageRank, undefined);
			for (const [metric, role] of [
				["winsAsSpymaster", "spymaster"],
				["winsAsOperative", "operative"],
			]) {
				assert.deepEqual(stats[metric], {
					$sum: {
						$cond: [
							{
								$and: [
									{ $eq: ["$players.rank", 1] },
									{ $eq: ["$players.details.role", role] },
								],
							},
							1,
							0,
						],
					},
				});
			}
			return [{ gamesPlayed: 5, winsAsSpymaster: 2, winsAsOperative: 1 }];
		}
		if (filter.gameId === SECRET_HITLER_GAME_ID) {
			assert.deepEqual(pipeline[1], { $unwind: "$players" });
			assert.deepEqual(pipeline[2], {
				$match: {
					"players.userId": "player",
					"players.status": { $ne: "abandoned" },
				},
			});
			const stats = pipeline[3].$group;
			assert.equal(stats.averageRank, undefined);
			for (const [metric, roles] of [
				["winsAsLiberal", ["liberal"]],
				["winsAsFascist", ["fascist", "hitler"]],
			]) {
				assert.deepEqual(stats[metric], {
					$sum: {
						$cond: [
							{
								$and: [
									{ $eq: ["$players.rank", 1] },
									{ $in: ["$players.details.role", roles] },
								],
							},
							1,
							0,
						],
					},
				});
			}
			return [{ gamesPlayed: 4, winsAsLiberal: 1, winsAsFascist: 2 }];
		}
		assert.deepEqual(pipeline[1], {
			$set: { playerCount: { $size: "$players" } },
		});
		assert.deepEqual(pipeline[2], { $unwind: "$players" });
		assert.deepEqual(pipeline[3], {
			$match: {
				"players.userId": "player",
				"players.status": { $ne: "abandoned" },
			},
		});
		const { totals, ranks } = pipeline[4].$facet;
		const stats = totals[0].$group;
		assert.deepEqual(stats.averageRank, {
			$avg: {
				$cond: [
					{ $eq: ["$players.status", "forfeited"] },
					"$playerCount",
					"$players.rank",
				],
			},
		});
		assert.deepEqual(ranks, [
			{ $match: { "players.rank": { $gt: 0 } } },
			{ $group: { _id: "$players.rank", gamesPlayed: { $sum: 1 } } },
			{ $sort: { _id: 1 } },
			{ $project: { _id: 0, rank: "$_id", gamesPlayed: 1 } },
		]);
		assert.ok(!pipeline.some((stage) => "$limit" in stage));
		if (filter.gameId === "splendor") {
			assert.deepEqual(stats.averagePrestige, {
				$avg: "$players.details.prestigePoints",
			});
			assert.deepEqual(stats.maxPrestige, {
				$max: "$players.details.prestigePoints",
			});
			const prestige = matchingHistory(filter).map(
				(match) =>
					match.players.find(({ userId }) => userId === "player").details
						.prestigePoints,
			);
			return [
				{
					totals: [
						{
							gamesPlayed: prestige.length,
							averageRank: 2,
							averagePrestige:
								prestige.reduce((sum, score) => sum + score, 0) /
								prestige.length,
							maxPrestige: Math.max(...prestige),
						},
					],
					ranks: [{ rank: 2, gamesPlayed: prestige.length }],
				},
			];
		}
		assert.equal(filter.gameId, VALE_GAME_ID);
		assert.deepEqual(stats.averageScore, { $avg: "$players.details.score" });
		assert.deepEqual(stats.maxScore, { $max: "$players.details.score" });
		return [
			{
				totals: [
					{
						gamesPlayed: 19,
						averageRank: 39 / 19,
						averageScore: 725 / 19,
						maxScore: 40,
					},
				],
				ranks: [{ rank: 2, gamesPlayed: 18 }],
			},
		];
	});
	t.mock.method(
		CompletedMatch,
		"findOne",
		({ _id, "players.userId": userId }) => ({
			lean: async () => {
				const match = matches.find(
					(entry) =>
						entry._id === _id &&
						entry.players.some((standing) => standing.userId === userId),
				);
				return match && { resultVersion: 1, ...match };
			},
		}),
	);

	const { origin } = await startServer(t, {});
	const get = (suffix, account) =>
		fetch(`${origin}/api/auth/match-history${suffix}`, {
			headers: account ? { Cookie: account.cookie } : {},
		});
	assert.equal((await get("")).status, 401);
	assert.equal((await get("?game=invalid%20game", player)).status, 400);
	assert.equal((await get("?game=splendor&maxScore=30", player)).status, 400);
	assert.equal(
		(await get(`?game=${VALE_GAME_ID}&maxScore=15`, player)).status,
		400,
	);
	const all = await (await get("", player)).json();
	assert.equal(all.matches.length, 20);
	assert.deepEqual(
		all.matches.map(({ id }) => id),
		matches
			.toSorted((a, b) => b.completedAt - a.completedAt)
			.slice(0, 20)
			.map(({ _id }) => _id),
	);
	assert.equal(all.nextCursor, undefined);
	assert.deepEqual(all.stats, {
		gamesPlayed: 38,
		topGames: [
			{ gameId: VALE_GAME_ID, gamesPlayed: 19 },
			{ gameId: "splendor", gamesPlayed: 15 },
			{ gameId: SECRET_HITLER_GAME_ID, gamesPlayed: 4 },
		],
	});

	const vale = await (await get(`?game=${VALE_GAME_ID}`, player)).json();
	assert.deepEqual(
		vale.matches.map(({ id, gameId }) => [id, gameId]),
		valeMatches.toReversed().map(({ _id }) => [_id, VALE_GAME_ID]),
	);
	assert.equal(vale.matches[0].rank, 2);
	assert.equal(vale.matches[1].status, "forfeited");
	assert.equal(vale.matches[2].status, "abandoned");
	assert.equal(vale.matches[2].rank, undefined);
	assert.deepEqual(vale.stats, {
		gamesPlayed: 19,
		averageRank: 39 / 19,
		averageScore: 725 / 19,
		maxScore: 40,
		ranks: [{ rank: 2, gamesPlayed: 18 }],
	});
	const splendor = await (await get("?game=splendor", player)).json();
	assert.deepEqual(
		splendor.matches.map(({ id, gameId }) => [id, gameId]),
		splendorMatches.toReversed().map(({ _id }) => [_id, "splendor"]),
	);
	assert.deepEqual(splendor.stats, {
		gamesPlayed: 15,
		averageRank: 2,
		averagePrestige: 172 / 15,
		maxPrestige: 20,
		ranks: [{ rank: 2, gamesPlayed: 15 }],
	});
	assert.deepEqual(
		splendor.matches.slice(0, 3).map(({ maxScore }) => maxScore),
		[25, 15, 20],
	);
	for (const [target, played, average, max] of [
		[15, 13, 148 / 13, 12],
		[20, 1, 20, 20],
		[25, 1, 4, 4],
	]) {
		const filtered = await (
			await get(`?game=splendor&maxScore=${target}`, player)
		).json();
		assert.equal(filtered.matches.length, played);
		assert.ok(filtered.matches.every(({ maxScore }) => maxScore === target));
		assert.deepEqual(filtered.stats, {
			gamesPlayed: played,
			averageRank: 2,
			averagePrestige: average,
			maxPrestige: max,
			ranks: [{ rank: 2, gamesPlayed: played }],
		});
	}
	const codenames = await (
		await get(`?game=${CODENAMES_GAME_ID}`, player)
	).json();
	assert.deepEqual(codenames.stats, {
		gamesPlayed: 5,
		winsAsSpymaster: 2,
		winsAsOperative: 1,
	});
	assert.equal(codenames.matches[0].endReason, "aborted");
	assert.equal(codenames.matches[0].status, "abandoned");
	const codenamesDetails = await (
		await get(`/${codenames.matches[0].id}`, player)
	).json();
	const expectedStandings = (roster) =>
		roster.map(({ userId, ...standing }) => ({
			...standing,
			...(userId === "player" && { isHistoryPlayer: true }),
		}));
	assert.deepEqual(codenamesDetails.players, expectedStandings(earlyPlayers));
	const secretHitler = await (
		await get(`?game=${SECRET_HITLER_GAME_ID}`, player)
	).json();
	assert.deepEqual(secretHitler.stats, {
		gamesPlayed: 4,
		winsAsLiberal: 1,
		winsAsFascist: 2,
	});
	assert.deepEqual(
		secretHitler.matches.map(({ rank }) => rank),
		[2, 1, 1, 1],
	);
	const secretHitlerPath = `/${secretHitler.matches[1].id}`;
	assert.equal((await get(secretHitlerPath, spectator)).status, 404);
	const secretHitlerDetails = await (
		await get(secretHitlerPath, player)
	).json();
	assert.deepEqual(secretHitlerDetails.players, [
		{
			displayName: "Player",
			rank: 1,
			details: { role: "hitler" },
			isHistoryPlayer: true,
		},
	]);
	const fullResult = await (
		await get(`/${splendor.matches[0].id}`, player)
	).json();
	assert.equal(fullResult.resultVersion, 2);
	assert.equal(fullResult.players[0].isHistoryPlayer, true);
	assert.deepEqual(fullResult.players[0].details, fullDetails);
	const legacyResult = await (
		await get(`/${splendor.matches[1].id}`, player)
	).json();
	assert.equal(legacyResult.resultVersion, 1);
	assert.equal(legacyResult.players[0].isHistoryPlayer, true);
	assert.deepEqual(legacyResult.players[0].details, {
		prestigePoints: 4,
		purchasedCards: [exactCard, ambiguousCard],
		claimedNobles: [isabella],
	});
	const matchPath = `/${vale.matches[0].id}`;
	assert.equal((await get(matchPath, spectator)).status, 404);
	const details = await (await get(matchPath, player)).json();
	assert.deepEqual(details.players, expectedStandings(players));
	const interruptedDetails = await (
		await get(`/${vale.matches[2].id}`, player)
	).json();
	assert.deepEqual(interruptedDetails.players, expectedStandings(abandoned));
});

test(
	"account deletion clears Vale connections, room membership and chat while other accounts retain access",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const deleteFriendships = t.mock.method(
			Friendship,
			"deleteMany",
			async (filter, { session }) => {
				assert.ok(session);
				assert.equal(filter.members, "host");
			},
		);
		const deleteMessages = t.mock.method(
			DirectMessage,
			"deleteMany",
			async (filter, { session }) => {
				assert.ok(session);
				assert.deepEqual(filter.$or, [
					{ senderId: "host" },
					{ recipientId: "host" },
				]);
			},
		);
		const deleteRoomRequests = t.mock.method(
			FriendRoomRequest,
			"deleteMany",
			async (filter, { session }) => {
				assert.ok(session);
				assert.deepEqual(filter.$or, [
					{ requesterId: "host" },
					{ targetId: "host" },
				]);
			},
		);
		const sharedMatch = {
			players: [
				{ userId: "host", displayName: "Host", avatarId: "avatar_1", rank: 1 },
				{ userId: "guest", rank: 2 },
			],
		};
		const singleAccountMatch = {
			players: [{ userId: "host", displayName: "Host", rank: 1 }, { rank: 2 }],
		};
		const otherMatch = { players: [{ userId: "guest", rank: 1 }] };
		const matches = new Set([sharedMatch, singleAccountMatch, otherMatch]);
		const deleteMatches = t.mock.method(
			CompletedMatch,
			"deleteMany",
			async (filter, { session }) => {
				assert.ok(session);
				const userId = filter["players.userId"];
				assert.deepEqual(filter.players.$not.$elemMatch, {
					userId: { $exists: true, $ne: userId },
				});
				for (const match of matches) {
					if (
						match.players.some((player) => player.userId === userId) &&
						match.players.every(
							(player) => !player.userId || player.userId === userId,
						)
					)
						matches.delete(match);
				}
			},
		);
		const anonymizeMatches = t.mock.method(
			CompletedMatch,
			"updateMany",
			async (filter, update, { session, arrayFilters }) => {
				assert.ok(session);
				const userId = filter["players.userId"];
				assert.deepEqual(arrayFilters, [{ "player.userId": userId }]);
				for (const match of matches) {
					for (const player of match.players.filter(
						(entry) => entry.userId === userId,
					)) {
						for (const path of Object.keys(update.$unset))
							delete player[path.split(".").at(-1)];
					}
				}
			},
		);
		const hostAccount = createSession({ id: "host", displayName: "Host" });
		const guestAccount = createSession({ id: "guest", displayName: "Guest" });
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
		});
		const namespace = `/${VALE_GAME_ID}`;
		const host = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, hostAccount) },
			}),
		);
		const guest = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, guestAccount) },
			}),
		);
		const {
			roomDetail: { id: roomId },
		} = await request(host, RoomEvents.CREATE, { name: "Deletion test" });
		assert.ok((await request(guest, RoomEvents.JOIN, { roomId })).ok);
		assert.ok(
			(
				await request(host, ChatEvents.SEND, {
					roomId,
					text: "Host message",
					requestId: "a",
				})
			).ok,
		);
		assert.ok(
			(
				await request(guest, ChatEvents.SEND, {
					roomId,
					text: "Guest message",
					requestId: "b",
				})
			).ok,
		);
		const disconnected = receive(host, "disconnect");
		const left = receive(guest, RoomEvents.LEFT);
		const deleted = await postAuth(
			origin,
			"profile/delete",
			hostAccount.cookie,
			{
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ confirmed: true }),
			},
		);
		assert.equal(deleted.status, 204);
		assert.equal(deleteFriendships.mock.callCount(), 1);
		assert.equal(deleteMessages.mock.callCount(), 1);
		assert.equal(deleteRoomRequests.mock.callCount(), 1);
		assert.equal(deleteMatches.mock.callCount(), 1);
		assert.equal(anonymizeMatches.mock.callCount(), 1);
		assert.deepEqual([...matches], [sharedMatch, otherMatch]);
		assert.deepEqual(sharedMatch.players, [
			{ rank: 1 },
			{ userId: "guest", rank: 2 },
		]);
		assert.deepEqual(otherMatch.players, [{ userId: "guest", rank: 1 }]);
		assert.equal(await disconnected, "io server disconnect");
		assert.deepEqual(
			(await left).roomDetail.players.map(({ userId }) => userId),
			["guest"],
		);
		const history = await request(guest, ChatEvents.HISTORY, { roomId });
		assert.deepEqual(
			history.entries.map(({ userId }) => userId),
			["guest", "guest"],
		);
		assert.ok(
			(
				await request(guest, ChatEvents.SEND, {
					roomId,
					text: "Still here",
					requestId: "c",
				})
			).ok,
		);
		const updated = await request(guest, ChatEvents.HISTORY, { roomId });
		assert.ok(updated.entries.at(-1).id > history.entries.at(-1).id);
		assert.equal(
			(await postAuth(origin, "socket-ticket", hostAccount.cookie)).status,
			401,
		);
		assert.ok((await request(guest, RoomEvents.LEAVE, { roomId })).ok);
	},
);

test(
	"a password change preserves the current session and revokes sockets and tickets for other sessions",
	{ timeout: 8_000 },
	async (t) => {
		const createSession = testAccounts(t);
		const currentPassword = "old-password";
		const user = {
			id: "player",
			displayName: "Player",
			provider: "Boardom",
			passwordHash: await hashPassword(currentPassword),
		};
		const current = createSession(user);
		const other = createSession(user);
		const { origin, newClient } = await startServer(t, {
			socketAccess: createSocketAccess(),
		});
		const namespace = `/${VALE_GAME_ID}`;
		const currentSocket = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, current) },
			}),
		);
		const otherSocket = await connect(
			newClient(namespace, {
				auth: { ticket: await getTicket(origin, other) },
			}),
		);
		const unusedTicket = await getTicket(origin, other);
		const disconnected = receive(otherSocket, "disconnect");

		const changed = await postAuth(origin, "profile/password", current.cookie, {
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ currentPassword, newPassword: "new-password" }),
		});
		assert.equal(changed.status, 204);
		assert.equal(await disconnected, "io server disconnect");
		const lobbyRooms = receive(currentSocket, LobbyEvents.ROOMS);
		currentSocket.emit(LobbyEvents.GET_ROOMS);
		assert.deepEqual(await lobbyRooms, []);
		assert.equal(
			(await postAuth(origin, "socket-ticket", current.cookie)).status,
			200,
		);
		assert.equal(
			(await postAuth(origin, "socket-ticket", other.cookie)).status,
			401,
		);
		await assert.rejects(
			connect(newClient(namespace, { auth: { ticket: unusedTicket } })),
			{ message: "UNAUTHORIZED" },
		);
	},
);
