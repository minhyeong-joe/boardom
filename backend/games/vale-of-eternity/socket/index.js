import { registerRoomSockets } from "../../../realtime/rooms/sockets.js";
import { sendRoomVote } from "../../../realtime/rooms/votes.js";
import { spectatorState } from "./broadcast.js";
import { GameEvents, LobbyEvents, RoomEvents } from "./contracts.js";
import { logSocketEvent, withGameEventLogging } from "./logging.js";
import { valeRoomHandlers } from "./handlers/room.js";
import { handleCancelAction } from "./handlers/transactions.js";
import {
	handleGameStart, handleHuntPick, handleSell, handleTame, handleSummon,
	handleRemove, handleActivate, handleRespond, handleEndTurn,
} from "./handlers/game.js";
import { valeRooms, getRoom, getRoomBySocketId, toRoomDetail, toRoomInfo } from "./store/rooms.js";
import { deleteGame, getGame, toClientState, updateGamePlayerSocketId } from "./store/game.js";
import { expireGameClock } from "./store/timing.js";

function discardGame(io, room) {
	deleteGame(room.id);
	room.status = "waiting";
	io.to(room.id).emit(GameEvents.ENDED, { reason: "ended_early", roomId: room.id });
	io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
	io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
}

export function registerSocketHandlers(io, resolveIdentity, acquireMembership, saveMatch, roomNamespaces) {
	registerRoomSockets(io, {
		store: valeRooms,
		handlers: valeRoomHandlers,
		roomNamespaces,
		resolveIdentity,
		acquireMembership,
		saveMatch,
		voteOptions: { getGame, discardGame },
		logSocketEvent,
		updateGamePlayerSocketId,
		onConnection(socket, restoreRoom) {
			const { userId } = socket.data;
			// All game requests are logged after their synchronous handlers finish.
			const onGame = (event, handler, spectatorAllowed = false) =>
				socket.on(
					event,
					withGameEventLogging(event, io, socket, (requestIo, requestSocket, payload) => {
						const room = getRoomBySocketId(socket.id);
						if (
							!spectatorAllowed &&
							room?.spectators.some((member) => member.socketId === socket.id)
						) {
							return requestSocket.emit(GameEvents.ERROR, {
								message: "Spectators cannot take game actions.",
							});
						}
						if (!spectatorAllowed && room && expireGameClock(getGame(room.id))) return;
						return handler(requestIo, requestSocket, payload);
					}),
				);
			onGame(GameEvents.START, (io, socket) => handleGameStart(io, socket, saveMatch), true);
			onGame(GameEvents.HUNT_PICK, handleHuntPick);
			onGame(GameEvents.SELL, handleSell);
			onGame(GameEvents.TAME, handleTame);
			onGame(GameEvents.SUMMON, handleSummon);
			onGame(GameEvents.REMOVE, handleRemove);
			onGame(GameEvents.ACTIVATE, handleActivate);
			onGame(GameEvents.RESPOND, handleRespond);
			onGame(GameEvents.CANCEL, handleCancelAction);
			onGame(GameEvents.END_TURN, (io, socket) => handleEndTurn(io, socket, saveMatch));

			socket.on(GameEvents.VIEW_PLAYER, (payload) => {
				const room = getRoomBySocketId(socket.id);
				if (!room || room.id !== payload?.roomId) return;
				const member = room.spectators.find(
					(spectator) => spectator.socketId === socket.id,
				);
				const game = getGame(room.id);
				if (
					!member ||
					game?.phase === "finished" ||
					!game?.players.some((player) => player.userId === payload.playerId)
				)
					return;
				member.viewedPlayerId = payload.playerId;
				socket.emit(GameEvents.STATE, spectatorState(game, member));
			});

			onGame(
				GameEvents.REQUEST_STATE,
				(io, socket, payload) => {
					const roomId = payload?.roomId;
					const room = restoreRoom(roomId, false);
					if (!room) {
						if (getRoom(roomId)?.kickedPlayers.has(userId)) {
							socket.emit(RoomEvents.KICKED, { roomId });
							return;
						}
						socket.emit(GameEvents.ENDED, {
							reason: "session_expired",
							username: socket.data.username,
							roomId,
						});
						return;
					}

					socket.emit(RoomEvents.JOINED, { roomDetail: toRoomDetail(room) });
					const player = room.players.find((player) => player.userId === userId);
					if (player) sendRoomVote(io, room, player);
					const game = getGame(room.id);
					if (game && game.phase !== "finished") {
						const member = room.spectators.find(
							(spectator) => spectator.socketId === socket.id,
						);
						socket.emit(
							GameEvents.STATE,
							member ? spectatorState(game, member) : toClientState(game, userId),
						);
					}
				},
				true,
			);
		},
	});
}
