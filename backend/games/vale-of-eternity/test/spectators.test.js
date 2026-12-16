import test from "node:test";
import assert from "node:assert/strict";
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from "../../../../shared/game-timer.mjs";
import { registerSocketHandlers } from "../socket/index.js";
import { ChatEvents, GameEvents, RoomEvents } from "../socket/contracts.js";
import { getGame } from "../socket/store/game.js";
import { getRoom } from "../socket/store/rooms.js";
import { beginTransaction, clearTransaction, getTransaction } from "../socket/store/transactions.js";

function makeRoom({ maxPlayers = 2, saveMatch, pace } = {}) {
	let connect;
	const sockets = new Map();
	const io = {
		sockets,
		use() {},
		on(_event, callback) { connect = callback; },
		to(target) {
			return { emit(event, payload) {
				for (const socket of sockets.values()) {
					if (socket.id === target || socket.rooms.has(target)) socket.emit(event, payload);
				}
			} };
		},
	};
	registerSocketHandlers(io, undefined, undefined, saveMatch);
	const connectUser = (userId, id = userId) => {
		const handlers = new Map();
		const events = [];
		const socket = {
			id, data: { userId, username: userId }, rooms: new Set(),
			on(event, callback) { handlers.set(event, callback); },
			onAny() {},
			join(target) { this.rooms.add(target); },
			leave(target) { this.rooms.delete(target); },
			to(target) { return io.to(target); },
			emit(event, payload) { events.push({ event, payload }); },
			request(event, payload) {
				let result;
				handlers.get(event)(payload, (response) => { result = response; });
				return result;
			},
			last(event) { return events.findLast((entry) => entry.event === event)?.payload; },
		};
		sockets.set(id, socket);
		connect(socket);
		return socket;
	};
	const host = connectUser("host");
	const { roomDetail } = host.request(RoomEvents.CREATE, {
		name: "Spectators", maxPlayers, allowSpectators: true, isPrivate: true, password: "fixture", pace,
	});
	return { host, roomId: roomDetail.id, connectUser };
}

test("the timeout cue precedes the automatic action and the expired turn rejects late moves", (t) => {
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100_000 });
	const { host, roomId, connectUser } = makeRoom({ pace: "fast" });
	const player = connectUser("player");
	try {
		player.request(RoomEvents.JOIN, { roomId, password: "fixture" });
		player.request(RoomEvents.READY);
		host.request(GameEvents.START);
		const game = getGame(roomId);
		const [left, next] = Object.values(game.boardZones).flat();
		const sendLatePick = () => host.request(GameEvents.HUNT_PICK, { cardId: next, round: 1, huntPicksDone: 0 });
		t.mock.timers.tick(30_000);
		assert.deepEqual(host.last(GAME_TIMER_EXPIRED), { roomId });
		assert.equal(player.last(GAME_TIMER_EXPIRED), undefined);
		sendLatePick();
		t.mock.timers.tick(GAME_TIMER_EXPIRY_DELAY_MS - 1);
		sendLatePick();
		assert.equal(game.huntPicksDone, 0);
		assert.equal(player.last(GameEvents.ACTION).action, "start");
		t.mock.timers.tick(1);
		assert.equal(game.huntPicksDone, 1);
		assert.equal(player.last(GameEvents.ACTION).cardId, left);
		assert.equal(player.last(GameEvents.STATE).timer.remainingMs, 15_000);
	} finally {
		for (const socket of [player, host]) socket.request(RoomEvents.LEAVE, { roomId });
	}
});

test("unanimous anonymous kick votes remove the target from the waiting room", async () => {
	const saved = [];
	const { host, roomId, connectUser } = makeRoom({ maxPlayers: 3, saveMatch: (match) => saved.push(match) });
	const target = connectUser("target");
	const player = connectUser("player");
	const spectator = connectUser("spectator");
	for (const socket of [target, player, spectator]) socket.request(RoomEvents.JOIN, { roomId, password: "fixture" });
	const start = { roomId, kind: "kick", targetUserId: "target" };
	try {
		assert.equal(spectator.request(RoomEvents.VOTE_START, start).ok, false);
		assert.equal(target.request(RoomEvents.VOTE_START, start).ok, false);
		const chatBeforeKick = spectator.request(ChatEvents.HISTORY, { roomId }).entries;
		assert.equal(host.request(RoomEvents.VOTE_START, start).ok, true);
		assert.equal(target.request(RoomEvents.VOTE_START, { roomId, kind: "end-early" }).code, "UNAVAILABLE");
		const rejectedVoteId = player.last(RoomEvents.VOTE_STATE).vote.id;
		assert.equal(player.request(RoomEvents.VOTE_CAST, { roomId, voteId: rejectedVoteId, yes: false }).ok, true);
		assert.deepEqual(host.last(RoomEvents.VOTE_STATE), { roomId, vote: null });
		assert.equal(target.last(RoomEvents.VOTE_STATE), undefined);
		assert.equal(target.last(RoomEvents.KICKED), undefined);
		assert.equal(spectator.last(RoomEvents.END_EARLY_VOTE_STARTED), undefined);
		assert.deepEqual(spectator.request(ChatEvents.HISTORY, { roomId }).entries, chatBeforeKick);

		assert.equal(host.request(RoomEvents.VOTE_START, start).ok, true);
		assert.equal(player.request(RoomEvents.VOTE_START, start).code, "VOTE_ACTIVE");
		const { vote } = player.last(RoomEvents.VOTE_STATE);
		assert.deepEqual(Object.keys(vote).sort(), ["hasVoted", "id", "kind", "remainingMs", "targetName"]);
		assert.equal(vote.targetName, "target");
		assert.equal(vote.hasVoted, false);
		assert.equal(host.last(RoomEvents.VOTE_STATE).vote.hasVoted, true);
		assert.equal(target.last(RoomEvents.VOTE_STATE), undefined);
		assert.equal(spectator.last(RoomEvents.VOTE_STATE), undefined);
		const yes = { roomId, voteId: vote.id, yes: true };
		assert.equal(target.request(RoomEvents.VOTE_CAST, yes).ok, false);
		assert.equal(spectator.request(RoomEvents.VOTE_CAST, yes).ok, false);
		assert.equal(host.request(RoomEvents.VOTE_CAST, yes).ok, false);
		assert.equal(host.request(RoomEvents.VOTE_CAST, { ...yes, yes: false }).ok, false);
		assert.equal(target.last(RoomEvents.KICKED), undefined);

		const reconnected = connectUser("player", "reconnected-player");
		assert.equal(reconnected.request(RoomEvents.RESUME, { roomId }).ok, true);
		reconnected.request(GameEvents.REQUEST_STATE, { roomId });
		assert.equal(reconnected.last(RoomEvents.VOTE_STATE).vote.id, vote.id);
		assert.equal(player.request(RoomEvents.VOTE_CAST, yes).ok, false);
		assert.equal(reconnected.request(RoomEvents.VOTE_CAST, yes).ok, true);
		assert.deepEqual(target.last(RoomEvents.KICKED), { roomId });
		assert.equal(target.rooms.has(roomId), false);
		assert.deepEqual(getRoom(roomId).players.map(({ userId }) => userId), ["host", "player"]);
		assert.equal(getRoom(roomId).status, "waiting");
		assert.equal(getGame(roomId), null);
		assert.equal(spectator.last(GameEvents.ENDED), undefined);
		const kickedEntry = spectator.last(ChatEvents.ENTRY).entry;
		assert.equal(kickedEntry.kind, "kicked");
		assert.equal(kickedEntry.username, "target");
		assert.equal(host.last(RoomEvents.LEFT).kicked, true);
		assert.deepEqual(spectator.request(ChatEvents.HISTORY, { roomId }).entries.slice(chatBeforeKick.length), [kickedEntry]);
		await Promise.resolve();
		assert.deepEqual(saved, []);
		const kickedReconnect = connectUser("target", "target-reconnected");
		kickedReconnect.request(GameEvents.REQUEST_STATE, { roomId });
		assert.deepEqual(kickedReconnect.last(RoomEvents.KICKED), { roomId });
		reconnected.request(RoomEvents.LEAVE, { roomId });
	} finally {
		for (const socket of [target, player, spectator, host]) socket.request(RoomEvents.LEAVE, { roomId });
	}
});

test("a two-player match allows End Early with the initiator's automatic Yes and rejects kick votes", async () => {
	const saved = [];
	const { host, roomId, connectUser } = makeRoom({ maxPlayers: 4, saveMatch: (match) => saved.push(match) });
	const player = connectUser("player");
	const spectator = connectUser("spectator");
	player.request(RoomEvents.JOIN, { roomId, password: "fixture" });
	const start = { roomId, kind: "end-early" };
	const kick = { roomId, kind: "kick", targetUserId: "player" };
	try {
		assert.equal(host.request(RoomEvents.VOTE_START, start).ok, false);
		assert.equal(host.request(RoomEvents.VOTE_START, kick).ok, false);
		player.request(RoomEvents.READY);
		host.request(GameEvents.START);
		spectator.request(RoomEvents.JOIN, { roomId, password: "fixture" });
		assert.equal(host.request(RoomEvents.VOTE_START, kick).ok, false);
		assert.equal(player.last(RoomEvents.VOTE_STATE), undefined);
		const game = getGame(roomId);
		beginTransaction(game, "player");
		assert.equal(host.request(RoomEvents.VOTE_START, start).ok, true);
		assert.deepEqual(spectator.last(RoomEvents.END_EARLY_VOTE_STARTED), { roomId });
		assert.equal(spectator.last(RoomEvents.VOTE_STATE), undefined);
		const firstVoteId = host.last(RoomEvents.VOTE_STATE).vote.id;
		assert.equal(player.request(RoomEvents.VOTE_CAST, { roomId, voteId: firstVoteId, yes: false }).ok, true);
		assert.deepEqual(host.last(RoomEvents.VOTE_STATE), { roomId, vote: null });
		const failedEntry = spectator.last(ChatEvents.ENTRY).entry;
		assert.equal(failedEntry.kind, "end-early-vote");
		assert.equal(failedEntry.outcome, "rejected");
		assert.equal(failedEntry.userId, undefined);
		assert.equal(getGame(roomId), game);
		assert.ok(getTransaction(roomId));

		assert.equal(player.request(RoomEvents.VOTE_START, start).ok, true);
		const voteId = host.last(RoomEvents.VOTE_STATE).vote.id;
		assert.equal(host.request(RoomEvents.VOTE_CAST, { roomId, voteId: firstVoteId, yes: true }).ok, false);
		assert.equal(player.last(RoomEvents.VOTE_STATE).vote.hasVoted, true);
		assert.equal(player.request(RoomEvents.VOTE_CAST, { roomId, voteId, yes: true }).ok, false);
		assert.equal(getGame(roomId), game);
		assert.equal(host.request(RoomEvents.VOTE_CAST, { roomId, voteId, yes: true }).ok, true);
		assert.equal(getGame(roomId), null);
		assert.equal(getTransaction(roomId), undefined);
		assert.equal(getRoom(roomId).status, "waiting");
		assert.equal(getRoom(roomId).players.length, 2);
		await Promise.resolve();
		assert.deepEqual(saved, []);
		assert.deepEqual(spectator.last(GameEvents.ENDED), { reason: "ended_early", roomId });
		const passedEntry = spectator.last(ChatEvents.ENTRY).entry;
		assert.equal(passedEntry.kind, "end-early-vote");
		assert.equal(passedEntry.outcome, "passed");
		assert.deepEqual(spectator.request(ChatEvents.HISTORY, { roomId }).entries.slice(-2), [failedEntry, passedEntry]);
	} finally {
		for (const socket of [player, spectator, host]) socket.request(RoomEvents.LEAVE, { roomId });
	}
});

test("an idle ballot expires after 30 seconds for both kinds of vote", (t) => {
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100_000 });
	const { host, roomId, connectUser } = makeRoom({ maxPlayers: 3 });
	const player = connectUser("player");
	const target = connectUser("target");
	for (const socket of [player, target]) {
		socket.request(RoomEvents.JOIN, { roomId, password: "fixture" });
		socket.request(RoomEvents.READY);
	}
	try {
		for (const kind of ["kick", "end-early"]) {
			if (kind === "end-early") host.request(GameEvents.START);
			const game = getGame(roomId);
			const previousChat = host.last(ChatEvents.ENTRY);
			assert.equal(host.request(RoomEvents.VOTE_START, { roomId, kind, targetUserId: "target" }).ok, true);
			const { id: voteId, remainingMs } = player.last(RoomEvents.VOTE_STATE).vote;
			assert.equal(remainingMs, 30_000);
			assert.equal(host.last(RoomEvents.VOTE_STATE).vote.hasVoted, true);
			t.mock.timers.tick(29_999);
			assert.equal(host.last(RoomEvents.VOTE_STATE).vote.id, voteId);
			t.mock.timers.tick(1);
			assert.deepEqual(host.last(RoomEvents.VOTE_STATE), { roomId, vote: null });
			if (kind === "end-early") {
				assert.equal(host.last(ChatEvents.ENTRY).entry.outcome, "expired");
			} else {
				assert.equal(host.last(ChatEvents.ENTRY), previousChat);
			}
			assert.equal(player.request(RoomEvents.VOTE_CAST, { roomId, voteId, yes: true }).ok, false);
			assert.equal(getGame(roomId), game);
			assert.equal(target.last(RoomEvents.KICKED), undefined);
		}
	} finally {
		for (const socket of [player, target, host]) socket.request(RoomEvents.LEAVE, { roomId });
	}
});

test("idle presence follows the room connection without affecting chat", () => {
	const { host, roomId, connectUser } = makeRoom();
	const player = connectUser("player");
	const spectator = connectUser("spectator");
	const otherTab = connectUser("player", "other-tab");
	assert.equal(player.request(RoomEvents.JOIN, { roomId, password: "fixture" }).ok, true);
	assert.equal(spectator.request(RoomEvents.JOIN, { roomId, password: "fixture" }).ok, true);

	const roomDetail = () => host.last(RoomEvents.UPDATED).roomDetail;
	const playerPresence = () => roomDetail().players.find((member) => member.userId === "player");
	player.request(RoomEvents.SET_IDLE, { roomId, isIdle: true });
	assert.equal(playerPresence().isConnected, true);
	assert.equal(playerPresence().isIdle, true);
	otherTab.request(RoomEvents.SET_IDLE, { roomId, isIdle: false });
	player.request(RoomEvents.SET_IDLE, { roomId: "unrelated", isIdle: false });
	assert.equal(playerPresence().isIdle, true);
	assert.equal(player.request(ChatEvents.SEND, { roomId, requestId: "idle-message", text: "Still here" }).ok, true);
	assert.equal(host.last(ChatEvents.ENTRY).entry.text, "Still here");

	player.request(RoomEvents.SET_IDLE, { roomId, isIdle: false });
	assert.equal(playerPresence().isIdle, undefined);
	player.request(RoomEvents.SET_IDLE, { roomId, isIdle: true });
	assert.equal(otherTab.request(RoomEvents.RESUME, { roomId }).ok, true);
	assert.equal(playerPresence().isIdle, undefined);

	spectator.request(RoomEvents.SET_IDLE, { roomId, isIdle: true });
	assert.equal(roomDetail().spectators[0].isIdle, true);
	spectator.leave(roomId);
	spectator.request("disconnect");
	assert.equal(roomDetail().spectators[0].isIdle, undefined);
	const reconnectedSpectator = connectUser("spectator", "spectator-reconnected");
	assert.equal(reconnectedSpectator.request(RoomEvents.RESUME, { roomId }).ok, true);
	reconnectedSpectator.request(RoomEvents.LEAVE, { roomId });
	otherTab.request(RoomEvents.LEAVE, { roomId });
	host.request(RoomEvents.LEAVE, { roomId });
});

test("players and spectators share chat from their current entrance onward", () => {
	const { host, roomId, connectUser } = makeRoom();
	const join = (socket) => socket.request(RoomEvents.JOIN, { roomId, password: "fixture" });
	const history = (socket) => socket.request(ChatEvents.HISTORY, { roomId });
	const send = (socket, text) => socket.request(ChatEvents.SEND, { roomId, text, requestId: text });
	assert.equal(send(host, "Before joining").ok, true);

	const player = connectUser("player");
	assert.deepEqual(history(player), { ok: false, code: "NOT_IN_ROOM" });
	assert.equal(send(player, "Outside the room").code, "NOT_IN_ROOM");
	assert.equal(join(player).ok, true);
	player.request(RoomEvents.READY);
	player.request(RoomEvents.READY);
	player.request(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
	player.request(RoomEvents.SET_ROLE, { roomId, role: "player" });
	assert.deepEqual(history(player).entries.map(({ kind }) => kind), ["join", "ready", "ready", "role", "role"]);
	assert.deepEqual(history(player).entries.filter(({ kind }) => kind === "ready").map(({ isReady }) => isReady), [true, false]);

	const viewer = connectUser("viewer");
	assert.equal(join(viewer).roomDetail.currentSpectators, 1);
	assert.deepEqual(history(viewer).entries.map(({ kind, username }) => [kind, username]), [["join", "viewer"]]);
	assert.equal(send(viewer, "Hello from the stands").ok, true);
	assert.equal(player.last(ChatEvents.ENTRY).entry.text, "Hello from the stands");
	assert.equal(send(player, "Hello from the board").ok, true);
	assert.equal(viewer.last(ChatEvents.ENTRY).entry.text, "Hello from the board");

	viewer.leave(roomId);
	viewer.request("disconnect", "transport close");
	assert.equal(send(host, "While you were away").ok, true);
	const refreshed = connectUser("viewer", "viewer-refreshed");
	assert.deepEqual(history(refreshed).entries.map(({ text }) => text), [undefined, "Hello from the stands", "Hello from the board", "While you were away"]);
	assert.equal(history(viewer).code, "NOT_IN_ROOM");
	refreshed.request(RoomEvents.LEAVE, { roomId });
	assert.equal(host.last(ChatEvents.ENTRY).entry.kind, "leave");
	assert.equal(join(refreshed).ok, true);
	assert.deepEqual(history(refreshed).entries.map(({ kind }) => kind), ["join"]);

	host.request(RoomEvents.UPDATE, { roomId, allowSpectators: false, confirmRemoveSpectators: true });
	assert.equal(player.last(ChatEvents.ENTRY).entry.kind, "leave");
	assert.equal(history(refreshed).code, "NOT_IN_ROOM");
	player.request(RoomEvents.LEAVE, { roomId });
	host.request(RoomEvents.LEAVE, { roomId });
});

test("chat throttles bursts by account and acknowledges a retried send only once", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 100_000 });
	const { host, roomId, connectUser } = makeRoom();
	const send = (socket, requestId, text = requestId) => socket.request(ChatEvents.SEND, { roomId, text, requestId });
	assert.equal(send(host, "empty", "   ").code, "INVALID_MESSAGE");
	assert.equal(send(host, "too-long", "x".repeat(501)).code, "INVALID_MESSAGE");
	assert.deepEqual(send(host, "first"), { ok: true, retryAfterMs: 0 });
	assert.deepEqual(send(host, "first"), { ok: true, retryAfterMs: 0 });
	for (let index = 2; index < 10; index++) {
		assert.deepEqual(send(host, `message-${index}`), { ok: true, retryAfterMs: 0 });
	}
	assert.deepEqual(send(host, "tenth"), { ok: true, retryAfterMs: 10_000 });
	const refreshed = connectUser("host", "host-refreshed");
	assert.equal(refreshed.request(RoomEvents.RESUME, { roomId }).ok, true);
	refreshed.request(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
	const history = refreshed.request(ChatEvents.HISTORY, { roomId });
	assert.equal(history.retryAfterMs, 10_000);
	assert.equal(history.entries.filter(({ kind }) => kind === "message").length, 10);
	assert.deepEqual(send(refreshed, "eleventh"), { ok: false, code: "RATE_LIMITED", retryAfterMs: 10_000 });
	t.mock.timers.tick(10_000);
	assert.deepEqual(send(refreshed, "eleventh"), { ok: true, retryAfterMs: 0 });
	refreshed.request(RoomEvents.LEAVE, { roomId });
});

test("spectators can join a live match, change viewpoints and leave without changing gameplay", () => {
	const { host, roomId, connectUser } = makeRoom();
	host.request(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
	assert.equal(getRoom(roomId).players.length, 0);
	assert.equal(getRoom(roomId).hostUserId, "host");

	const first = connectUser("first");
	const second = connectUser("second");
	for (const player of [first, second]) {
		assert.equal(player.request(RoomEvents.JOIN, { roomId, password: "fixture" }).ok, true);
		player.request(RoomEvents.READY);
	}
	host.request(GameEvents.START);
	const game = getGame(roomId);
	assert.deepEqual(game.players.map((p) => p.userId), ["first", "second"]);
	assert.equal(host.last(GameEvents.STATE).viewedPlayerId, "first");
	game.players[0].hand = [7];
	game.players[1].hand = [9];

	const viewer = connectUser("viewer");
	assert.equal(viewer.request(RoomEvents.JOIN, { roomId, password: "wrong" }).code, "WRONG_PASSWORD");
	const joined = viewer.request(RoomEvents.JOIN, { roomId, password: "fixture" }).roomDetail;
	assert.equal(joined.currentPlayers, 2);
	assert.equal(joined.currentSpectators, 2);
	viewer.request(GameEvents.REQUEST_STATE, { roomId });
	assert.equal(viewer.last(GameEvents.STATE).viewedPlayerId, "first");
	assert.deepEqual(viewer.last(GameEvents.STATE).players.map((p) => p.hand), [[7], []]);

	const transaction = beginTransaction(game, "second");
	transaction.draft.players[1].hand = [9, 17];
	transaction.draft.pendingInteraction = { type: "choice", forUserId: "second" };
	viewer.request(GameEvents.VIEW_PLAYER, { roomId, playerId: "second" });
	assert.deepEqual(viewer.last(GameEvents.STATE).players.map((p) => p.hand), [[], [9]]);
	assert.equal(viewer.last(GameEvents.STATE).pendingInteraction, null);
	clearTransaction(roomId);
	viewer.request(GameEvents.HUNT_PICK, { cardId: 7 });
	assert.match(viewer.last(GameEvents.ERROR).message, /Spectators/);
	assert.equal(game.huntPicksDone, 0);

	const matchCard = Object.values(game.boardZones).flat()[0];
	first.request(GameEvents.HUNT_PICK, { cardId: matchCard });
	assert.equal(viewer.last(GameEvents.ACTION).cardId, matchCard);
	assert.equal(viewer.last(GameEvents.STATE).huntPicksDone, 1);
	assert.equal(viewer.last(GameEvents.STATE).viewedPlayerId, "second");

	const replacement = connectUser("viewer", "viewer-reconnected");
	assert.equal(replacement.request(RoomEvents.RESUME, { roomId }).ok, true);
	replacement.request(GameEvents.REQUEST_STATE, { roomId });
	assert.equal(replacement.last(GameEvents.STATE).viewedPlayerId, "second");
	replacement.request(RoomEvents.LEAVE, { roomId });
	host.request(RoomEvents.LEAVE, { roomId });
	assert.equal(getRoom(roomId).hostUserId, "first");
	assert.equal(getGame(roomId), game);
	assert.equal(game.huntPicksDone, 1);
	first.request(RoomEvents.LEAVE, { roomId });
	second.request(RoomEvents.LEAVE, { roomId });
});

test("disabling spectating requires a seated host and confirmation with spectators present", () => {
	const { host, roomId, connectUser } = makeRoom();
	host.request(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
	host.request(RoomEvents.UPDATE, { roomId, allowSpectators: false, confirmRemoveSpectators: true });
	assert.equal(host.last(RoomEvents.ERROR).code, "HOST_MUST_PLAY");
	host.request(RoomEvents.SET_ROLE, { roomId, role: "player" });
	const viewer = connectUser("viewer");
	viewer.request(RoomEvents.JOIN, { roomId, password: "fixture" });
	viewer.request(RoomEvents.SET_ROLE, { roomId, role: "spectator" });
	host.request(RoomEvents.UPDATE, { roomId, allowSpectators: false });
	assert.equal(host.last(RoomEvents.ERROR).code, "CONFIRM_REMOVE_SPECTATORS");
	assert.equal(getRoom(roomId).spectators.length, 1);
	host.request(RoomEvents.UPDATE, { roomId, allowSpectators: false, confirmRemoveSpectators: true });
	assert.deepEqual(viewer.last(RoomEvents.SPECTATING_DISABLED), { roomId });
	assert.equal(viewer.rooms.has(roomId), false);
	assert.equal(getRoom(roomId).spectators.length, 0);
	assert.equal(getRoom(roomId).allowSpectators, false);
	host.request(RoomEvents.LEAVE, { roomId });
});

