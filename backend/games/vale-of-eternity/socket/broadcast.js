import { GameEvents } from "./contracts.js";
import { recordValeMilestones } from "../avatar-unlocks.js";
import { getGame, toClientState } from "./store/game.js";
import { getRoom } from "./store/rooms.js";
import { updateGameClock } from "./store/timing.js";

export function emitGameAction(io, roomId, action, details) {
	if (io.emitGameAction) return io.emitGameAction(roomId, action, details);
	io.to(roomId).emit(GameEvents.ACTION, action);
}

export function spectatorState(game, member) {
	const selected = game.players.find((player) => player.userId === member.viewedPlayerId)
		?? game.players[game.firstPlayerIndex];
	member.viewedPlayerId = selected?.userId;
	// Serialize the committed game with one visible hand and no private choice state.
	return toClientState(game, selected?.userId, { spectator: true });
}

export function broadcastGameState(io, game, finalStandings) {
	// Effects also broadcast transaction drafts. Only the stored game can earn milestones.
	if (getGame(game.roomId) === game) recordValeMilestones(game);
	updateGameClock(game);
	const room = getRoom(game.roomId);
	const standings = finalStandings ? { finalStandings } : {};
	for (const player of game.players) {
		if (finalStandings && !room?.players.some((member) => member.socketId === player.socketId)) continue;
		io.to(player.socketId).emit(GameEvents.STATE, { ...toClientState(game, player.userId), ...standings });
	}
	for (const spectator of room?.spectators ?? []) {
		io.to(spectator.socketId).emit(GameEvents.STATE, { ...spectatorState(game, spectator), ...standings });
	}
}
