import test from "node:test";
import assert from "node:assert/strict";
import { GAME_TIMER_EXPIRED, GAME_TIMER_EXPIRY_DELAY_MS } from "../../../../shared/game-timer.mjs";
import { broadcastGameState, spectatorState } from "../socket/broadcast.js";
import { handleGameStart, handleHuntPick, handleRespond, handleSell, handleSummon } from "../socket/handlers/game.js";
import { deleteGame, getGame, toClientState } from "../socket/store/game.js";
import { addPlayer, createRoom, removePlayer } from "../socket/store/rooms.js";
import { expireGameClock, gameClock, pendingChoice } from "../socket/store/timing.js";

function setup(t, pace) {
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100_000 });
	const errors = [];
	const timeoutRecipients = [];
	const host = { id: "A", data: { userId: "A" }, emit: (event, data) => errors.push({ event, data }) };
	const io = { to: (recipient) => ({ emit(event) {
		if (event === GAME_TIMER_EXPIRED) timeoutRecipients.push(recipient);
	} }) };
	const room = createRoom("A", "A", "A", { name: "Timed Vale", pace });
	addPlayer(room.id, "B", "B", "B");
	room.players[1].isReady = true;
	handleGameStart(io, host);
	const game = getGame(room.id);
	t.after(() => {
		deleteGame(room.id);
		for (const player of [...room.players]) removePlayer(room.id, player.socketId);
	});
	const clock = () => gameClock(game);
	const advance = (ms) => t.mock.timers.tick(ms);
	const expire = () => {
		const { endsAt, expired } = clock();
		advance(Math.max(0, endsAt - Date.now()));
		if (!expired) advance(GAME_TIMER_EXPIRY_DELAY_MS);
	};
	return { game, room, host, io, errors, timeoutRecipients, clock, expire, advance };
}

test("Chill publishes no countdown", (t) => {
	const { game } = setup(t, "chill");
	assert.equal(toClientState(game, "A").timer, undefined);
});

test("only the opening hunt gets extra time; expiries use board order and tame remaining cards", (t) => {
	const { game, room, io, clock, expire } = setup(t, "slow");
	const displayOrder = Object.values(game.boardZones).flat();
	assert.equal(clock().durationMs, 60_000);
	room.players[0].isConnected = false;
	for (const [index, userId] of ["A", "B", "B", "A"].entries()) {
		assert.equal(clock().userId, userId);
		if (index > 0) assert.equal(clock().durationMs, 30_000);
		expire();
		assert.equal(game.boardMarkers[displayOrder[index]], userId);
		if (index === 1) {
			const errors = [];
			const other = { id: "B", data: { userId: "B" }, emit: (_, data) => errors.push(data.message) };
			handleHuntPick(io, other, { cardId: displayOrder[3], round: game.round, huntPicksDone: 1 });
			assert.deepEqual(errors, ["This hunting pick is no longer current"]);
		}
	}
	assert.equal(clock().durationMs, 60_000);
	expire();
	assert.deepEqual(game.players[0].hand, [displayOrder[0], displayOrder[3]]);
	assert.equal(clock().userId, "B");
	assert.equal(expireGameClock(game), false, "the next player has a fresh deadline");
});

test("a timed-out owner prompt can hand off to a separate opponent timer and continue the expired turn", (t) => {
	const { game, host, io, errors, timeoutRecipients, clock, expire, advance } = setup(t, "fast");
	assert.equal(clock().durationMs, 30_000);
	expire();
	assert.equal(clock().durationMs, 15_000);
	game.phase = "action";
	game.activePlayerIndex = 0;
	game.players[0].hand = [64];
	game.players[0].stones = { red: 1, blue: 0, purple: 1 };
	game.players[1].area = [19, 24];
	broadcastGameState(io, game);
	assert.equal(clock().durationMs, 45_000);
	const deadline = clock().endsAt;
	advance(5_000);
	handleSummon(io, host, { cardId: 64, payment: { red: 1, purple: 1 } });
	assert.equal(clock().endsAt, deadline);
	expire();
	assert.equal(pendingChoice(game).forUserId, "B");
	assert.equal(clock().durationMs, 10_000);
	assert.equal(toClientState(game, "A").timer.opponent, true);
	assert.equal(toClientState(game, "B").timer.userId, "B");
	const spectator = spectatorState(game, { viewedPlayerId: "A" });
	assert.equal(spectator.timer.userId, "B");
	assert.equal(spectator.pendingInteraction, null);
	expire();
	assert.deepEqual(game.players[1].area, [24]);
	assert.equal(game.activePlayerIndex, 1);
	assert.deepEqual(errors, []);
	assert.deepEqual(timeoutRecipients, ["A", "A", "B"], "emit once to the clock owner, including when an expired turn resumes");
});

test("deleting a game during the timeout cue cancels the automatic action", (t) => {
	const { game, clock, timeoutRecipients, advance } = setup(t, "fast");
	advance(clock().durationMs);
	assert.deepEqual(timeoutRecipients, ["A"]);
	deleteGame(game.roomId);
	advance(GAME_TIMER_EXPIRY_DELAY_MS);
	assert.deepEqual(game.boardMarkers, {});
});

test("opponent choices pause the owner's remaining time and reject late replies", (t) => {
	const { game, host, io, clock, expire, advance } = setup(t, "slow");
	game.phase = "action";
	game.players[0].hand = [64];
	game.players[0].stones = { red: 1, blue: 0, purple: 1 };
	game.players[1].area = [19, 24];
	broadcastGameState(io, game);
	advance(15_000);
	handleSummon(io, host, { cardId: 64, payment: { red: 1, purple: 1 } });
	handleRespond(io, host, { interactionId: pendingChoice(game).interactionId, value: "B" });
	const choiceId = pendingChoice(game).interactionId;
	assert.equal(clock().durationMs, 20_000);
	expire();
	assert.equal(clock().userId, "A");
	assert.equal(clock().endsAt - Date.now(), 45_000);
	const errors = [];
	const other = { id: "B", data: { userId: "B" }, emit: (_, data) => errors.push(data.message) };
	handleRespond(io, other, { interactionId: choiceId, value: 24 });
	assert.deepEqual(game.players[1].area, [24]);
	assert.deepEqual(errors, ["No pending interaction"]);
});

test("overflow timeout discards by base stone color and Resolution activates from the left", (t) => {
	const { game, host, io, clock, expire } = setup(t, "slow");
	game.phase = "action";
	game.boardZones = { fire: [9], water: [], earth: [], wind: [], dragon: [] };
	game.boardMarkers = { 9: "A" };
	game.players[0].stones = { red: 2, blue: 1, purple: 1 };
	game.players[0].stoneValueBonus.red = 20;
	broadcastGameState(io, game);
	handleSell(io, host, { cardId: 9 });
	assert.equal(pendingChoice(game).type, "stoneOverflow");
	expire();
	assert.deepEqual(game.players[0].stones, { red: 2, blue: 1, purple: 1 });
	game.phase = "resolution";
	game.activePlayerIndex = 0;
	game.players[0].area = [24, 52];
	game.players[1].area = [38];
	game.players[0].stones = { red: 0, blue: 0, purple: 1 };
	broadcastGameState(io, game);
	assert.equal(clock().durationMs, 60_000);
	expire();
	assert.deepEqual(game.players[0].activeEffectsUsed, [24, 52]);
	assert.deepEqual(game.players[0].stones, { red: 0, blue: 3, purple: 0 });
	assert.equal(game.activePlayerIndex, 1);
});
