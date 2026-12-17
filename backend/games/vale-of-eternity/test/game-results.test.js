import test from "node:test";
import assert from "node:assert/strict";
import { registerSocketHandlers } from "../socket/index.js";
import { GameEvents, RoomEvents } from "../socket/contracts.js";
import { createRoom, addPlayer, removePlayer } from "../socket/store/rooms.js";
import { createGame, getGame, deleteGame, summonCard, discardFromArea } from "../socket/store/game.js";
import { completedValeMatch } from "../results.js";

test("Vale shares the rank for equal scores and summoned card counts", () => {
	const game = { players: [
		{ userId: "a", score: 70, area: [] },
		{ userId: "b", score: 70, area: [1] },
		{ userId: "c", score: 60, area: [2, 3] },
		{ userId: "d", score: 70, area: [4] },
	] };
	assert.deepEqual(completedValeMatch(game).players.map(({ userId, rank }) => [userId, rank]),
		[["b", 1], ["d", 1], ["a", 3], ["c", 4]]);
});

test("Vale results retain the families of summoned cards that left the play area", () => {
	const player = { hand: [1, 16], area: [], discard: [], score: 0, stones: { red: 0, blue: 0, purple: 0 } };
	const game = { players: [player], discardPile: [] };
	summonCard(game, player, 1, {});
	summonCard(game, player, 16, {});
	discardFromArea(game, player, 1);
	const { details } = completedValeMatch(game).players[0];
	assert.deepEqual(details.summonedFamilies, ["fire", "water"]);
	assert.deepEqual(details.summonedCardIds, [16]);
});

test("finished results are saved once before delivery and are not replayed in the waiting room", async () => {
	const events = [];
	let connect;
	const io = {
		use() {},
		on(event, handler) { if (event === "connection") connect = handler; },
		to(target) { return { emit: (event, payload) => events.push({ target, event, payload }) }; },
		sockets: new Map(),
	};
	const saved = [];
	const pendingSave = Promise.withResolvers();
	registerSocketHandlers(io, undefined, undefined, (match) => {
		saved.push(match);
		return pendingSave.promise;
	});
	const makeSocket = (id, userId) => {
		const handlers = new Map();
		const socket = {
			id,
			data: { userId, username: userId },
			on: (event, handler) => handlers.set(event, handler),
			onAny() {},
			join() {},
			leave() {},
			emit: (event, payload) => events.push({ target: id, event, payload }),
			to: io.to,
			request: (event, ...args) => handlers.get(event)(...args),
		};
		io.sockets.set(id, socket);
		connect(socket);
		return socket;
	};
	const host = makeSocket("host-socket", "host");
	const guest = makeSocket("guest-socket", "guest");
	const room = createRoom(host.id, "host", "host", { name: "Results regression" });
	addPlayer(room.id, guest.id, "guest", "guest");
	try {
		room.status = "in-progress";
		const game = createGame(room.id, room.players);
		game.phase = "resolution";
		game.round = 10;
		game.activePlayerIndex = 0;
		game.firstPlayerIndex = 0;
		game.players[0].score = 40;
		game.players[0].hand = [2];
		game.players[0].area = [1];
		game.players[1].score = 40;
		host.request(GameEvents.END_TURN);
		host.request(GameEvents.END_TURN);
		await Promise.resolve();
		assert.equal(saved.length, 1);
		assert.equal(saved[0]._id, game.matchId);
		assert.deepEqual(saved[0].players.map(({ userId, rank, details }) => [userId, rank, details.score, details.summonedCardIds]),
			[["host", 1, 40, [1]], ["guest", 2, 40, []]]);
		assert.ok(saved[0].players.every((player) => !("hand" in player.details)));
		assert.ok(!events.some(({ event }) => event === GameEvents.STATE));
		pendingSave.resolve();
		await new Promise(setImmediate);
		assert.equal(room.status, "waiting");
		assert.equal(getGame(room.id), null);
		const finalStates = events.filter(({ event }) => event === GameEvents.STATE);
		assert.equal(finalStates.length, 2);
		assert.ok(finalStates.every(({ payload }) => payload.phase === "finished"));
		assert.deepEqual(finalStates[0].payload.finalStandings.map(({ rank }) => rank), [1, 2]);
		assert.ok(finalStates[0].payload.finalStandings.every((player) => !("userId" in player)));
		const endTurnEvent = events.find(({ event }) => event === GameEvents.ACTION)?.payload;
		assert.equal(endTurnEvent?.userId, "host");
		assert.equal(endTurnEvent?.automatic, true);
		assert.deepEqual(endTurnEvent?.skippedPlayers, [{ userId: "guest", username: "guest" }]);

		const assertWaitingSnapshot = (socket) => {
			events.length = 0;
			socket.request(GameEvents.REQUEST_STATE, { roomId: room.id });
			assert.ok(events.some(({ event, payload }) =>
				event === RoomEvents.JOINED && payload.roomDetail.status === "waiting"));
			assert.ok(!events.some(({ event }) => event === GameEvents.STATE));
		};
		assertWaitingSnapshot(host);
		assertWaitingSnapshot(guest);

		// A new participant and a former participant both enter the waiting room.
		const newcomer = makeSocket("new-socket", "new");
		newcomer.request(RoomEvents.JOIN, { roomId: room.id }, (result) => assert.equal(result.ok, true));
		assertWaitingSnapshot(newcomer);
		guest.request(RoomEvents.LEAVE, { roomId: room.id }, (result) => assert.equal(result.ok, true));
		guest.request(RoomEvents.JOIN, { roomId: room.id }, (result) => assert.equal(result.ok, true));
		assertWaitingSnapshot(guest);
		assertWaitingSnapshot(host);

		// Taking over in another tab must not restore the old result either.
		const replacement = makeSocket("replacement-socket", "host");
		replacement.request(RoomEvents.RESUME, { roomId: room.id }, (result) => assert.equal(result.ok, true));
		assertWaitingSnapshot(replacement);

		// Active games still restore normally.
		room.status = "in-progress";
		createGame(room.id, room.players);
		events.length = 0;
		replacement.request(GameEvents.REQUEST_STATE, { roomId: room.id });
		assert.ok(events.some(({ event, payload }) => event === GameEvents.STATE && payload.phase !== "finished"));
	} finally {
		deleteGame(room.id);
		for (const player of [...room.players]) removePlayer(room.id, player.socketId);
	}
});
