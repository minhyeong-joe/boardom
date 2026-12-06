import test from "node:test";
import assert from "node:assert/strict";
import { withGameEventLogging } from "../socket/logging.js";
import { GameEvents } from "../socket/contracts.js";
import { createRoom, addPlayer, removePlayer } from "../socket/store/rooms.js";
import { createGame, deleteGame } from "../socket/store/game.js";
import { beginTransaction, clearTransaction } from "../socket/store/transactions.js";

test("event logs include outcomes, phase changes, and hands while excluding secrets and raw payloads", () => {
	const room = createRoom("log-host", "log-host", "Host", { name: "Logging" });
	addPlayer(room.id, "log-guest", "log-guest", "Guest");
	const game = createGame(room.id, room.players);
	const socket = { id: "log-host", data: { userId: "log-host", username: "Host" }, emit() {} };
	const lines = [];
	const originalLog = console.log;
	console.log = (line) => lines.push(line);
	const run = (event, handler, payload) => {
		withGameEventLogging(event, socket, handler)(payload);
		return JSON.parse(lines.at(-1));
	};
	try {
		const picked = run(GameEvents.HUNT_PICK, () => {
			game.players[1].hand = [42];
			game.players[0].stones.red = 3;
		}, { cardId: 42, password: "room-password" });
		assert.equal(picked.gameId, "vale-of-eternity");
		assert.equal(picked.roomId, room.id);
		assert.deepEqual(picked.actor, { userId: "log-host" });
		assert.equal(picked.event, GameEvents.HUNT_PICK);
		assert.equal(picked.outcome, "processed");
		assert.deepEqual(picked.hands, [
			{ userId: "log-host", cardIds: [] },
			{ userId: "log-guest", cardIds: [42] },
		]);

		const preview = run(GameEvents.SUMMON, () => {
			const tx = beginTransaction(game, "log-host");
			tx.draft.players[0].stones.red = 0;
			tx.draft.players[1].hand.push(43);
			tx.draft.pendingInteraction = { type: "choice", forUserId: "log-guest", context: { cardId: 42 } };
		});
		assert.equal(preview.phase, game.phase);
		assert.equal(preview.round, game.round);
		assert.deepEqual(preview.hands, picked.hands);
		const rejected = run(GameEvents.RESPOND, (s) => s.emit(GameEvents.ERROR, { message: "Not your interaction" }));
		assert.equal(rejected.outcome, "rejected");
		assert.equal(rejected.reason, "game_action_rejected");
		run(GameEvents.CANCEL, () => clearTransaction(room.id));
		const finished = run(GameEvents.END_TURN, () => {
			game.phase = "finished";
			deleteGame(room.id);
		});
		assert.equal(finished.phase, "finished");
		assert.equal(picked.phase, "hunting");
		assert.throws(() => run(GameEvents.START, () => { throw new Error("broken effect"); }), /broken effect/);
		assert.equal(JSON.parse(lines.at(-1)).outcome, "failed");
		for (const line of lines) {
			assert.doesNotMatch(line, /"(?:payload|gameState|drawDeck|hand|pendingTransaction)"|room-password|Not your interaction|broken effect/);
		}
	} finally {
		console.log = originalLog;
		deleteGame(room.id);
		for (const player of [...room.players]) removePlayer(room.id, player.socketId);
	}
});
