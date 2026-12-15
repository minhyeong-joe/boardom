import { createRoomHandlers } from "../../../../realtime/rooms/handlers.js";
import { publicStandings } from "../../../../matches/standings.js";
import { interruptedValeMatch, persistValeMatch } from "../../results.js";
import { GameEvents, RoomEvents } from "../contracts.js";
import { logSocketEvent } from "../logging.js";
import { deleteGame, getGame } from "../store/game.js";
import { valeRooms } from "../store/rooms.js";

export const valeRoomHandlers = createRoomHandlers(valeRooms, {
	logSocketEvent,
	parseSettings(payload) {
		return payload.pace === undefined || ["chill", "slow", "fast"].includes(payload.pace) ? payload : null;
	},
	handleGameDeparture(room, { deleted, wasPlayer, kicked, userId, username, member, saveMatch }) {
		const activeGame = wasPlayer ? getGame(room.id) : null;
		const game = activeGame?.phase !== "finished" ? activeGame : null;
		const reason = kicked ? "ended_early" : "player_left";
		logSocketEvent(RoomEvents.LEAVE, {
			roomId: room.id, userId, displayName: member?.username, game,
			outcome: game ? "ended" : "processed",
			reason: game ? reason : undefined,
		});

		if (game || deleted) deleteGame(room.id);
		if (!game) return;
		room.status = "waiting";

		let finalStandings;
		if (!kicked) {
			const match = interruptedValeMatch(game, userId);
			finalStandings = publicStandings(match.players);
			void persistValeMatch(saveMatch, match);
		}
		return {
			finalStandings,
			notify: (io) => io.to(room.id).emit(GameEvents.ENDED, {
				reason, roomId: room.id, ...(finalStandings && { username, finalStandings }),
			}),
		};
	},
	notifyExpired(socket, room, member, departure) {
		socket.emit(GameEvents.ENDED, {
			reason: "session_expired", username: member.username, roomId: room.id,
			finalStandings: departure?.finalStandings,
		});
	},
});

export const { handleRoomUpdate, removeAccountFromRooms: removeAccountFromVale } = valeRoomHandlers;
