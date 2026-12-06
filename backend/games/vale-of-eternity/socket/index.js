import { spectatorState } from "./broadcast.js";
import { logSocketEvent, withGameEventLogging } from "./logging.js";
import { roomMemberIdentity } from "../../../realtime/room-member.js";
import { handleCancelAction } from "./handlers/transactions.js";
import { handleVoteCast, handleVoteStart } from "./handlers/votes.js";
import { sendRoomVote } from "./store/votes.js";

import {
	handleRoomCreate,
	handleRoomEntry,
	handleRoomJoin,
	handleRoomLeave,
	handleRoomReady,
	handleRoomRole,
	handleRoomUpdate,
	removeRoomMember,
} from "./handlers/room.js";
import { handleLobbyRooms } from "./handlers/lobby.js";
import { handleChatHistory, handleChatSend } from "./handlers/chat.js";
import {
	getRoom,
	getRoomBySocketId,
	getRoomByUserId,
	updatePlayerSocketId,
	setPlayerConnected,
	toRoomDetail,
	roomMembers,
} from "./store/rooms.js";
import { scheduleDisconnect, cancelDisconnect } from "./store/sessions.js";
import {
	ChatEvents,
	LobbyEvents,
	RoomEvents,
	GameEvents,
} from "./contracts.js";
import {
	handleGameStart,
	handleHuntPick,
	handleSell,
	handleTame,
	handleSummon,
	handleRemove,
	handleActivate,
	handleRespond,
	handleEndTurn,
} from "./handlers/game.js";
import {
	getGame,
	toClientState,
	updateGamePlayerSocketId,
} from "./store/game.js";

export function registerSocketHandlers(
	io,
	resolveIdentity = () => null,
	acquireMembership,
	saveMatch,
) {
	io.use(async (socket, next) => {
		try {
			const identity = await resolveIdentity(socket);
			if (!identity?.userId?.trim() || !identity?.displayName?.trim()) {
				return next(new Error("UNAUTHORIZED"));
			}
			Object.assign(socket.data, roomMemberIdentity(identity), {
				accountUsername: identity.username,
				username: identity.displayName,
			});
			next();
		} catch {
			return next(new Error("UNAUTHORIZED"));
		}
	});
	io.on("connection", (socket) => {
		const { userId } = socket.data;
		logSocketEvent("socket:connected", { userId });
		socket.join("lobby");

		if (acquireMembership) {
			socket.use((_packet, next) => {
				const room = getRoomByUserId(userId);
				const membership =
					room &&
					roomMembers(room).find((member) => member.userId === userId)
						?.membership;
				if (membership && !membership.isActive()) membership.expire();
				next();
			});
		}
		const enter = (handler, payload, acknowledge) =>
			acquireMembership
				? handleRoomEntry(
						io,
						socket,
						payload,
						acknowledge,
						handler,
						acquireMembership,
						saveMatch,
					)
				: handler(io, socket, payload, acknowledge);
		socket.on(LobbyEvents.GET_ROOMS, () => handleLobbyRooms(io, socket));
		socket.on(RoomEvents.CREATE, (payload, acknowledge) =>
			enter(handleRoomCreate, payload, acknowledge),
		);
		socket.on(RoomEvents.JOIN, (payload, acknowledge) =>
			enter(handleRoomJoin, payload, acknowledge),
		);
		socket.on(RoomEvents.LEAVE, (payload, acknowledge) =>
		handleRoomLeave(io, socket, payload, acknowledge, saveMatch),
		);
		socket.on(RoomEvents.VOTE_START, (payload, acknowledge) =>
			handleVoteStart(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.VOTE_CAST, (payload, acknowledge) =>
			handleVoteCast(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.UPDATE, (payload) =>
			handleRoomUpdate(io, socket, payload),
		);
		socket.on(RoomEvents.SET_ROLE, (payload) =>
			handleRoomRole(io, socket, payload),
		);
		socket.on(RoomEvents.SET_IDLE, (payload) => {
			if (typeof payload?.isIdle !== "boolean") return;
			const room = getRoomBySocketId(socket.id);
			if (!room || room.id !== payload.roomId) return;
			const member = roomMembers(room).find((member) => member.socketId === socket.id);
			if (!member?.isConnected || Boolean(member.isIdle) === payload.isIdle) return;
			member.isIdle = payload.isIdle;
			io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
		});
		socket.on(RoomEvents.READY, () => {
			handleRoomReady(io, socket);
		});
		socket.on(ChatEvents.HISTORY, (payload, acknowledge) => {
			if (typeof acknowledge !== "function") return;
			const room =
				typeof payload?.roomId === "string"
					? restoreRoom(io, socket, payload.roomId, false)
					: null;
			handleChatHistory(room, socket, acknowledge);
		});
		socket.on(ChatEvents.SEND, (payload, acknowledge) =>
			handleChatSend(io, socket, payload, acknowledge),
		);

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
					return handler(requestIo, requestSocket, payload);
				}),
			);
		onGame(GameEvents.START, handleGameStart, true);
		onGame(GameEvents.HUNT_PICK, handleHuntPick);
		onGame(GameEvents.SELL, handleSell);
		onGame(GameEvents.TAME, handleTame);
		onGame(GameEvents.SUMMON, handleSummon);
		onGame(GameEvents.REMOVE, handleRemove);
		onGame(GameEvents.ACTIVATE, handleActivate);
		onGame(GameEvents.RESPOND, handleRespond);
		onGame(GameEvents.CANCEL, handleCancelAction);
		onGame(GameEvents.END_TURN, (io, socket) => handleEndTurn(io, socket, saveMatch));

		socket.on(RoomEvents.RESUME, (payload, acknowledge) => {
			if (typeof acknowledge !== "function") return;
			const room =
				typeof payload?.roomId === "string"
					? restoreRoom(io, socket, payload.roomId, true)
					: null;
			if (!room) {
				return acknowledge({
					ok: false,
					code: "NOT_IN_ROOM",
					message: "Your place in this room is no longer available",
				});
			}
			acknowledge({ ok: true, roomDetail: toRoomDetail(room) });
		});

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
				const room = restoreRoom(io, socket, roomId, false);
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

		socket.on("disconnect", () => {
			const { username } = socket.data;
			const room = getRoomBySocketId(socket.id);
			logSocketEvent("socket:disconnected", { userId, roomId: room?.id });
			// Player was only in the lobby — no grace period needed
			if (!room) return;

			const roomId = room.id;
			const socketId = socket.id; // captured for the timer closure
			const idleSpectator = room.spectators.some(
				(member) => member.socketId === socketId && member.isIdle,
			);

			// Mark the player as temporarily disconnected in the store
			setPlayerConnected(roomId, userId, false);

			// Tell the remaining room members so they can show a UI indicator
			if (room.players.some((player) => player.socketId === socketId)) {
				io.to(roomId).emit(RoomEvents.PLAYER_RECONNECTING, {
					userId,
					username,
				});
			} else if (idleSpectator) {
				io.to(roomId).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
			}

			scheduleDisconnect(userId, roomId, socketId, () => {
				const currentRoom = getRoomBySocketId(socketId);
				const player =
					currentRoom &&
					roomMembers(currentRoom).find((p) => p.userId === userId);
				if (currentRoom?.id !== roomId || !player || player.isConnected) return;
				removeRoomMember(io, roomId, socketId, userId, username, { saveMatch });
			});
		});
	});
}

function restoreRoom(io, socket, roomId, allowTakeover) {
	const { userId } = socket.data;
	const room = getRoomByUserId(userId);
	if (!room || (roomId !== undefined && room.id !== roomId)) return null;

	const player = roomMembers(room).find((p) => p.userId === userId);
	if (player.socketId !== socket.id) {
		if (player.isConnected && !allowTakeover) return null;
		const previousSocketId = player.socketId;
		const previousSocket = io.sockets.get(previousSocketId);

		const profile = {
			username: player.username,
			avatarId: socket.data.avatarId,
		};
		Object.assign(socket.data, {
			username: player.username,
			displayName: player.username,
		});
		updatePlayerSocketId(room.id, userId, socket.id, profile);
		updateGamePlayerSocketId(room.id, userId, socket.id, profile);
		cancelDisconnect(userId, room.id, previousSocketId);

		if (previousSocket) {
			previousSocket.leave(room.id);
			previousSocket.join("lobby");
			previousSocket.emit(RoomEvents.REPLACED, { roomId: room.id });
		}
		socket
			.to(room.id)
			.emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
	}
	socket.leave("lobby");
	socket.join(room.id);
	return room;
}
