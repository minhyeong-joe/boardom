import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { GameEvents, LobbyEvents, RoomEvents } from "../socket/contracts.js";
import { handleEndTurn, handleGameStart } from "../socket/handlers/game.js";
import { handleRoomUpdate } from "../socket/handlers/room.js";
import { deleteGame, getGame } from "../socket/store/game.js";
import { addPlayer, createRoom, removePlayer } from "../socket/store/rooms.js";

test("Vale chooses the first player independently of the room's seating mode", (t) => {
	const events = [];
	const emit = (event, payload) => events.push({ event, payload });
	const io = { to: () => ({ emit }) };
	const socketFor = (userId) => ({ id: userId, data: { userId }, emit });
	const host = socketFor("A");
	const room = createRoom(host.id, host.data.userId, "A", { name: "Starting order" });
	t.after(() => {
		deleteGame(room.id);
		for (const player of room.players) removePlayer(room.id, player.socketId);
	});
	for (const userId of ["B", "C", "D"]) {
		addPlayer(room.id, userId, userId, userId);
	}

	const huntingOrder = (game) => game.huntPickOrder.map((index) => game.players[index].userId);
	function start(expectedSeats, expectedTurns = expectedSeats) {
		for (const player of room.players) player.isReady = true;
		handleGameStart(io, host);
		const game = getGame(room.id);
		assert.equal(game.round, 1);
		assert.deepEqual(game.players.map(({ userId }) => userId), expectedSeats);
		assert.deepEqual(huntingOrder(game), [...expectedTurns, ...expectedTurns.toReversed()]);
		return game;
	}

	function advanceFromResolution(game) {
		game.phase = "resolution";
		game.activePlayerIndex = game.firstPlayerIndex;
		handleEndTurn(io, socketFor(game.players[game.activePlayerIndex].userId));
	}

	function finish(game) {
		game.round = 10;
		advanceFromResolution(game);
		assert.equal(getGame(room.id), null);
		assert.equal(room.status, "waiting");
	}

	const firstGame = start(["A", "B", "C", "D"]);
	assert.equal(events.find(({ event }) => event === LobbyEvents.ROOM_UPDATED).payload.firstPlayerMode, "rotating");
	advanceFromResolution(firstGame);
	assert.equal(firstGame.round, 2);
	assert.deepEqual(huntingOrder(firstGame), ["B", "C", "D", "A", "A", "D", "C", "B"]);
	finish(firstGame);
	finish(start(["A", "B", "C", "D"], ["B", "C", "D", "A"]));

	removePlayer(room.id, "B");
	finish(start(["A", "C", "D"], ["D", "A", "C"]));

	events.length = 0;
	handleRoomUpdate(io, host, { roomId: room.id, firstPlayerMode: "randomized" });
	assert.equal(events.find(({ event }) => event === LobbyEvents.ROOM_UPDATED).payload.firstPlayerMode, "randomized");
	assert.equal(events.find(({ event }) => event === RoomEvents.UPDATED).payload.roomDetail.firstPlayerMode, "randomized");

	const roster = ["A", "C", "D"];
	const seatPicker = t.mock.method(crypto, "randomInt", () => 2);
	finish(start(roster, ["D", "A", "C"]));
	seatPicker.mock.mockImplementation(() => 1);
	finish(start(roster, ["C", "D", "A"]));
	assert.deepEqual(room.players.map(({ userId }) => userId), roster);

	handleRoomUpdate(io, host, { roomId: room.id, firstPlayerMode: "rotating" });
	finish(start(["A", "C", "D"]));
	finish(start(roster, ["C", "D", "A"]));

	handleRoomUpdate(io, host, { roomId: room.id, seatOrder: "random" });
	for (const { picks, expectedSeats, expectedFirst } of [
		{ picks: [0, 0], expectedSeats: ["C", "D", "A"], expectedFirst: "A" },
		{ picks: [1, 0], expectedSeats: ["D", "A", "C"], expectedFirst: "D" },
	]) {
		seatPicker.mock.mockImplementation(() => picks.shift());
		for (const player of room.players) player.isReady = true;
		events.length = 0;
		handleGameStart(io, host);
		const game = getGame(room.id);
		const seats = game.players.map(({ userId }) => userId);
		assert.deepEqual(seats, expectedSeats);
		assert.equal(huntingOrder(game)[0], expectedFirst);
		assert.equal(game.players[game.firstPlayerIndex].score, 1);
		assert.deepEqual(events.find(({ event }) => event === GameEvents.STATE).payload.players.map(({ userId }) => userId), seats);
		finish(game);
		assert.deepEqual(room.players.map(({ userId }) => userId), roster);
	}

	handleRoomUpdate(io, host, { roomId: room.id, firstPlayerMode: "randomized" });
	const picks = [2, 0, 0];
	seatPicker.mock.mockImplementation(() => picks.shift());
	finish(start(["C", "D", "A"], ["D", "A", "C"]));
	assert.deepEqual(room.players.map(({ userId }) => userId), roster);
	assert.ok(!events.some(({ event }) => event === GameEvents.ERROR));
});
