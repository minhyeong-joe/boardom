import test from "node:test";
import assert from "node:assert/strict";
import { withGameEventLogging } from "../socket/logging.js";
import { GameEvents } from "../socket/contracts.js";
import { createRoom, addPlayer, removePlayer } from "../socket/store/rooms.js";
import { createGame, deleteGame } from "../socket/store/game.js";
import { beginTransaction, clearTransaction, getTransaction } from "../socket/store/transactions.js";
import { handleSummon, handleRespond } from "../socket/handlers/game.js";
import { emitGameAction } from "../socket/broadcast.js";

test("event logs include outcomes, phase changes, and hands while excluding secrets and raw payloads", () => {
	const room = createRoom("log-host", "log-host", "Host", { name: "Logging" });
	addPlayer(room.id, "log-guest", "log-guest", "Guest");
	const game = createGame(room.id, room.players);
	const socket = {
		id: "log-host",
		data: { userId: "log-host", accountUsername: "gamehost", username: "Host", displayName: "Host" },
		emit() {},
	};
	const io = { to: () => ({ emit() {} }) };
	const lines = [];
	const originalLog = console.log;
	console.log = (line) => lines.push(line);
	const run = (event, handler, payload) => {
		const start = lines.length;
		withGameEventLogging(event, io, socket, handler)(payload);
		return lines.slice(start).map((line) => JSON.parse(line));
	};
	try {
		const [picked, pickedState] = run(GameEvents.HUNT_PICK, (requestIo) => {
			game.players[1].hand = [42];
			game.players[0].stones.red = 3;
			emitGameAction(requestIo, room.id, { action: "hunt-pick", userId: "log-host", cardId: 42 });
		}, { cardId: 42, password: "room-password" });
		assert.equal(picked.kind, "action");
		assert.equal(pickedState.kind, "state");
		for (const key of ["timestamp", "gameId", "roomId", "matchId", "sequence"]) {
			assert.equal(picked[key], pickedState[key]);
		}
		assert.equal(picked.players, undefined);
		assert.equal(pickedState.actor, undefined);
		assert.equal(picked.gameId, "vale-of-eternity");
		assert.equal(picked.roomId, room.id);
		assert.deepEqual(picked.actor, { userId: "log-host", username: "gamehost", displayName: "Host" });
		assert.equal(picked.event, GameEvents.HUNT_PICK);
		assert.equal(picked.outcome, "processed");
		assert.deepEqual(picked.action, { type: "hunt-pick", cardId: 42, cardName: "Sand Giant" });
		assert.equal(picked.requestedCard, undefined);
		assert.equal(pickedState.draws.length, 4);
		assert.equal(pickedState.drawDeckCount, 66);
		assert.equal(pickedState.players[0].stones.red, 3);
		assert.equal(pickedState.players[0].stoneValueBonus, undefined);
		assert.deepEqual(pickedState.players.map(({ hand }) => hand), [
			{ cardIds: [], cardNames: [] },
			{ cardIds: [42], cardNames: ["Sand Giant"] },
		]);

		const [preview, previewState] = run(GameEvents.SUMMON, () => {
			const tx = beginTransaction(game, "log-host");
			tx.draft.players[0].stones.red = 0;
			tx.draft.players[1].hand.push(43);
			tx.draft.pendingInteraction = { type: "choice", forUserId: "log-guest", context: { cardId: 42 } };
		});
		assert.equal(previewState, undefined);
		assert.equal(preview.outcome, "pending");
		assert.equal(preview.matchId, picked.matchId);
		assert.equal(preview.sequence, picked.sequence + 1);
		const [rejected] = run(GameEvents.RESPOND, (_io, s) => s.emit(GameEvents.ERROR, { message: "Not your interaction" }));
		assert.equal(rejected.outcome, "rejected");
		assert.equal(rejected.reason, "game_action_rejected");
		const [cancelled, cancelledState] = run(GameEvents.CANCEL, () => clearTransaction(room.id));
		assert.equal(cancelled.outcome, "cancelled");
		assert.equal(cancelledState, undefined);
		assert.equal(run(GameEvents.REQUEST_STATE, () => {}).length, 1);
		const [, finished] = run(GameEvents.END_TURN, () => {
			game.phase = "finished";
			deleteGame(room.id);
		});
		assert.equal(finished.phase, "finished");
		assert.equal(pickedState.phase, "hunting");
		socket.data.accountUsername = "private@example.test";
		assert.deepEqual(run(GameEvents.REQUEST_STATE, () => {})[0].actor, { userId: "log-host", displayName: "Host" });
		assert.throws(() => run(GameEvents.START, () => { throw new Error("broken effect"); }), /broken effect/);
		assert.equal(JSON.parse(lines.at(-1)).outcome, "failed");
		for (const line of lines) {
			assert.doesNotMatch(line, /"(?:payload|gameState|drawDeck|pendingTransaction)"|room-password|Not your interaction|broken effect/);
		}
	} finally {
		console.log = originalLog;
		deleteGame(room.id);
		for (const player of [...room.players]) removePlayer(room.id, player.socketId);
	}
});

test("a committed multi-step summon logs its payment, choices, draws and summoned area", (t) => {
	const room = createRoom("replay-host", "replay-host", "Host", { name: "Replay" });
	addPlayer(room.id, "replay-guest", "replay-guest", "Guest");
	room.status = "in-progress";
	const game = createGame(room.id, room.players);
	Object.assign(game, { phase: "action", round: 10 });
	game.players[0].hand = [45, 14, 47];
	game.drawDeck = [42, 43];
	const logs = t.mock.method(console, "log", () => {});
	const broadcasts = [];
	const io = { to: () => ({ emit: (event, data) => broadcasts.push({ event, data }) }) };
	const socket = { id: "replay-host", data: { userId: "replay-host" }, emit() {} };
	const run = (event, handler, payload) => {
		const start = logs.mock.callCount();
		withGameEventLogging(event, io, socket, handler)(payload);
		return logs.mock.calls.slice(start).map(({ arguments: [line] }) => JSON.parse(line));
	};
	const respond = (value) => run(GameEvents.RESPOND, handleRespond, {
		value,
		interactionId: getTransaction(room.id)?.draft.pendingInteraction?.interactionId,
	});
	t.after(() => {
		deleteGame(room.id);
		for (const player of [...room.players]) removePlayer(room.id, player.socketId);
	});

	const [summon] = run(GameEvents.SUMMON, handleSummon, {
		cardId: 45,
		payment: { red: 0, blue: 0, purple: 0 },
	});
	assert.equal(summon.outcome, "pending");
	assert.equal(summon.actions, undefined);
	assert.deepEqual(summon.requestedCard, { cardId: 45, cardName: "Young Forest Spirit" });
	assert.equal(respond(14)[1], undefined);

	const [committed, state] = respond(47);
	assert.equal(committed.outcome, "processed");
	assert.deepEqual(committed.actions.map(({ type, payment, selection }) => ({ type, payment, selection })), [
		{ type: "summon", payment: { red: 0, blue: 0, purple: 0 }, selection: undefined },
		{ type: "respond", payment: undefined, selection: { cardId: 14, cardName: "Succubus" } },
		{ type: "respond", payment: undefined, selection: { cardId: 47, cardName: "Dandelion Spirit" } },
	]);
	assert.deepEqual(state.players[0].summoned, {
		cardIds: [45, 47], cardNames: ["Young Forest Spirit", "Dandelion Spirit"],
	});
	assert.deepEqual(state.draws, [{ cardId: 42, cardName: "Sand Giant", userId: "replay-host" }]);
	assert.equal(state.drawDeckCount, 1);
	assert.doesNotMatch(JSON.stringify([committed, state]), /"drawDeck":|"interactionId":/);
	assert.ok(broadcasts.filter(({ event }) => event === GameEvents.ACTION)
		.every(({ data }) => !("payment" in data) && !("selection" in data)));
});
