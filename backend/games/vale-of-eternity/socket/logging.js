import { GameEvents } from "./contracts.js";
import { VALE_GAME_ID } from "./game-id.js";
import { getRoomBySocketId } from "./store/rooms.js";
import { getGame } from "./store/game.js";

export function logSocketEvent(event, { userId, roomId = null, game, outcome = "processed", reason }) {
	console.log(JSON.stringify({
		timestamp: new Date().toISOString(),
		gameId: VALE_GAME_ID,
		event,
		roomId,
		actor: { userId },
		outcome,
		reason,
		round: game?.round,
		phase: game?.phase,
		hands: game?.players.map(({ userId, hand }) => ({ userId, cardIds: hand })),
	}));
}

export function withGameEventLogging(event, socket, handler) {
	return (...args) => {
		const roomBefore = getRoomBySocketId(socket.id);
		const gameBefore = roomBefore && getGame(roomBefore.id);
		let outcome = "processed";
		let reason;
		const observedSocket = Object.create(socket);
		observedSocket.emit = (name, data, ...rest) => {
			if (name === GameEvents.ERROR) {
				outcome = "rejected";
				reason = "game_action_rejected";
			} else if (name === GameEvents.ENDED && data?.reason === "session_expired") {
				outcome = "rejected";
				reason = "session_expired";
			}
			return socket.emit(name, data, ...rest);
		};
		try {
			return handler(observedSocket, ...args);
		} catch (error) {
			outcome = "failed";
			reason = "handler_exception";
			throw error;
		} finally {
			const room = getRoomBySocketId(socket.id) ?? roomBefore;
			logSocketEvent(event, {
				userId: socket.data.userId,
				roomId: room?.id,
				game: (room && getGame(room.id)) ?? gameBefore,
				outcome,
				reason,
			});
		}
	};
}
