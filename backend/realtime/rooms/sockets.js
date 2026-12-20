import { roomMemberIdentity } from "../room-member.js";
import { ChatEvents, LobbyEvents, RoomEvents } from "./events.js";
import { handleChatHistory, handleChatSend } from "./chat.js";
import { scheduleDisconnect, cancelDisconnect } from "./sessions.js";
import { roomMembers } from "./store.js";
import { createRoomVoteHandlers } from "./vote-handlers.js";
import { sendRoomVote } from "./votes.js";
import { authorizeFriendRoomJoin } from "../../auth/friend-room-requests.js";

export function registerRoomSockets(io, {
	store,
	handlers,
	resolveIdentity = () => null,
	acquireMembership,
	saveMatch,
	voteOptions,
	logSocketEvent = () => {},
	updateGamePlayerSocketId,
	onConnection,
	onRoomResume,
	onRoomPresenceChange,
	canSendRoomChat,
	roomNamespaces = new Map(),
}) {
	const {
		getAllRooms, getRoomBySocketId, getRoomByUserId, toRoomDetail, toRoomInfo,
		setPlayerConnected, updatePlayerSocketId,
	} = store;
	const {
		handleRoomCreate, handleRoomEntry, handleRoomJoin, handleRoomLeave, validateRoomJoin, getActiveUserCount,
		handleRoomReady, handleRoomRole, handleRoomUpdate, handleRoomShuffleSeats, handleTransferHost, removeRoomMember,
	} = handlers;
	const { handleVoteStart, handleVoteCast } = createRoomVoteHandlers(store, handlers, voteOptions);
	const gameId = io.name?.slice(1);
	const roomNamespace = {
		getRoomByUserId,
		toRoomInfo,
		leave(room, userId, requestingSocket) {
			const member = roomMembers(room).find((entry) => entry.userId === userId);
			const previousSocket = io.sockets.get(member.socketId);
			previousSocket?.leave(room.id);
			previousSocket?.join("lobby");
			const departure = removeRoomMember(io, room.id, member.socketId, userId, member.username, { saveMatch });
			if (previousSocket && previousSocket !== requestingSocket) {
				previousSocket.emit(RoomEvents.LEFT, { roomId: room.id, finalStandings: departure?.finalStandings });
			}
			return departure?.release;
		},
	};
	roomNamespaces.set(gameId, roomNamespace);

	function findMembership(userId) {
		const localRoom = getRoomByUserId(userId);
		if (localRoom) return { gameId, room: localRoom, namespace: roomNamespace };
		for (const [otherGameId, namespace] of roomNamespaces) {
			const room = namespace.getRoomByUserId(userId);
			if (room) return { gameId: otherGameId, room, namespace };
		}
	}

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
		const rejectEntry = (acknowledge, error) => {
			if (typeof acknowledge === "function") acknowledge({ ok: false, ...error });
			else socket.emit(RoomEvents.ERROR, error);
		};
		const enter = (handler, payload, acknowledge, admission, readAdmission) => {
			const enterRoom = readAdmission ? async (namespace, client, data, reply) => {
				const current = await readAdmission();
				if (!socket.connected || current.error) {
					return rejectEntry(reply, current.error ?? { code: "INVALID_INVITE", message: "This invitation is no longer available." });
				}
				handler(namespace, client, data, (response) => {
					if (response.ok) void current.consume().catch((error) => {
						logSocketEvent("room:friend_admission_cleanup_failed", { outcome: "failed", reason: error.name });
					});
					sendEntryResponse(reply, response);
				}, current);
			} : handler;
			const join = () => acquireMembership
				? handleRoomEntry(
						io,
						socket,
						payload,
						acknowledge,
						enterRoom,
						acquireMembership,
						saveMatch,
					)
				: enterRoom(io, socket, payload, acknowledge);
			const membership = findMembership(userId);
			if (!membership) return join();

			const { gameId: currentGameId, room, namespace } = membership;
			const confirmation = payload?.leaveRoom;
			const confirmedDeparture = confirmation?.gameId === currentGameId && confirmation?.roomId === room.id;
			const joining = handler === handleRoomJoin;
			const joiningCurrentRoom = joining && gameId === currentGameId && payload?.roomId === room.id;
			if (joining && !joiningCurrentRoom && (confirmedDeparture || payload?.inviteToken !== undefined || admission)) {
				const error = validateRoomJoin(payload, admission);
				if (error) {
					rejectEntry(acknowledge, error);
					return;
				}
			}
			if (confirmedDeparture && !joiningCurrentRoom) {
				return Promise.resolve(namespace.leave(room, userId, socket)).then(() => {
					if (socket.connected) return join();
				});
			}
			const error = {
				code: "ALREADY_IN_ROOM",
				message: "You already have a room. Return to it before joining another.",
				roomId: room.id,
				currentRoom: { ...namespace.toRoomInfo(room), gameId: currentGameId },
			};
			rejectEntry(acknowledge, error);
		};
		function sendEntryResponse(acknowledge, response) {
			if (typeof acknowledge === "function") acknowledge(response);
			else socket.emit(response.ok ? RoomEvents.JOINED : RoomEvents.ERROR, response);
		}
		socket.on(LobbyEvents.GET_ROOMS, () => {
			socket.join("lobby");
			socket.emit(LobbyEvents.ROOMS, getAllRooms().map(toRoomInfo));
			const room = getRoomByUserId(userId);
			socket.emit(RoomEvents.MEMBERSHIP, room ? toRoomInfo(room) : null);
		});
		socket.on(LobbyEvents.ACTIVE_USERS, (subscribe) => {
			if (subscribe === true) {
				socket.join(LobbyEvents.ACTIVE_USERS);
				socket.emit(LobbyEvents.ACTIVE_USERS, getActiveUserCount());
			} else if (subscribe === false) {
				socket.leave(LobbyEvents.ACTIVE_USERS);
			}
		});
		socket.on(RoomEvents.SESSION, (payload) => {
			const room = getRoomBySocketId(socket.id);
			if (room) {
				socket.emit(RoomEvents.SESSION, toRoomInfo(room));
			} else if (typeof payload?.roomId !== "string" || !restoreRoom(io, socket, payload.roomId, false)) {
				socket.emit(RoomEvents.SESSION, null);
			}
		});
		socket.on(RoomEvents.CREATE, (payload, acknowledge) =>
			enter(handleRoomCreate, payload, acknowledge),
		);
		socket.on(RoomEvents.JOIN, async (payload, acknowledge) => {
			if (payload?.friendAdmissionId === undefined) return enter(handleRoomJoin, payload, acknowledge);
			const readAdmission = () => authorizeFriendRoomJoin(gameId, payload.roomId, userId, payload.friendAdmissionId);
			try {
				const admission = await readAdmission();
				if (admission.error) return rejectEntry(acknowledge, admission.error);
				if (socket.connected) return await enter(handleRoomJoin, payload, acknowledge, admission, readAdmission);
			} catch (error) {
				logSocketEvent("room:friend_admission_failed", { outcome: "failed", reason: error.name });
				return rejectEntry(acknowledge, { code: "INVALID_INVITE", message: "This invitation is no longer available." });
			}
		});
		socket.on(RoomEvents.LEAVE, (payload, acknowledge) =>
			handleRoomLeave(io, socket, payload, acknowledge, saveMatch),
		);
		socket.on(RoomEvents.VOTE_START, (payload, acknowledge) =>
			handleVoteStart(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.VOTE_CAST, (payload, acknowledge) =>
			handleVoteCast(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.UPDATE, (payload, acknowledge) =>
			handleRoomUpdate(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.SHUFFLE_SEATS, (payload, acknowledge) =>
			handleRoomShuffleSeats(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.TRANSFER_HOST, (payload, acknowledge) =>
			handleTransferHost(io, socket, payload, acknowledge),
		);
		socket.on(RoomEvents.SET_ROLE, (payload, acknowledge) =>
			handleRoomRole(io, socket, payload, acknowledge),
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
		socket.on(RoomEvents.READY, (payload, acknowledge) => {
			handleRoomReady(io, socket, payload, typeof acknowledge === "function" ? acknowledge : undefined);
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
			handleChatSend(getRoomBySocketId(socket.id), io, socket, payload, acknowledge, canSendRoomChat),
		);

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
			onRoomResume?.(socket, room);
			const player = room.players.find((member) => member.userId === userId);
			if (player) sendRoomVote(io, room, player);
		});

		onConnection?.(socket, (roomId, allowTakeover) => restoreRoom(io, socket, roomId, allowTakeover));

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
					roomDetail: toRoomDetail(room),
				});
			} else if (idleSpectator) {
				io.to(roomId).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
			}
			onRoomPresenceChange?.(io, room);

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

	function restoreRoom(io, socket, roomId, allowTakeover) {
		const { userId } = socket.data;
		const room = getRoomByUserId(userId);
		if (!room || (roomId !== undefined && room.id !== roomId)) return null;

		const player = roomMembers(room).find((p) => p.userId === userId);
		const changingSocket = player.socketId !== socket.id;
		if (changingSocket) {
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
			updateGamePlayerSocketId?.(room.id, userId, socket.id, profile);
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
		if (changingSocket) {
			socket.emit(RoomEvents.SESSION, toRoomInfo(room));
			onRoomPresenceChange?.(io, room);
		}
		return room;
	}
}
