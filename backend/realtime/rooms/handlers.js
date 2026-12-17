import { LobbyEvents, RoomEvents } from "./events.js";
import { ROOM_SEAT_ORDERS } from "../../../shared/room-seats.mjs";
import { matchSeats } from "./seats.js";
import { roomMembers } from "./store.js";
import { cancelDisconnect } from "./sessions.js";
import { closeRoomVote } from "./votes.js";
import { publishChatEntry, removeAccountChat } from "./chat.js";
import { roomHasSeat } from "../room-directory.js";

function reply(socket, acknowledge, event, payload) {
	if (typeof acknowledge === "function") {
		acknowledge({ ok: event !== RoomEvents.ERROR, ...payload });
	} else {
		socket.emit(event, payload);
	}
}

export function createRoomHandlers(store, {
	parseSettings = (payload) => payload,
	logSocketEvent = () => {},
	handleGameDeparture = () => undefined,
	notifyExpired = (socket, room) => socket.emit(RoomEvents.LEFT, { roomId: room.id }),
	onRoomJoin,
	acknowledgeUpdates = false,
	acknowledgeRoles = false,
	canToggleReady = (room, userId) => room.hostUserId !== userId,
	minPlayers = 2,
	maxPlayers: playerLimit = 4,
} = {}) {
	const {
		createRoom, getRoom, getAllRooms, addPlayer, addSpectator, removePlayer, updateRoom,
		toRoomInfo, toRoomDetail, togglePlayerReady, getRoomBySocketId, getRoomByUserId, assignHost,
	} = store;

	function parseRoomSettings(payload, room) {
		const settings = parseSettings(payload, room);
		if (!settings || !store.supportsSeatOrder || payload.seatOrder === undefined) return settings;
		if (!ROOM_SEAT_ORDERS.includes(payload.seatOrder)) return null;
		return { ...settings, seatOrder: payload.seatOrder };
	}

	function getActiveUserCount() {
		return getAllRooms().reduce((total, room) => total + room.players.length + room.spectators.length, 0);
	}

	function publishActiveUsers(io) {
		io.to(LobbyEvents.ACTIVE_USERS).emit(LobbyEvents.ACTIVE_USERS, getActiveUserCount());
	}

	function rejectExistingRoom(socket, acknowledge) {
		const room = getRoomByUserId(socket.data.userId);
		if (room) {
			reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "ALREADY_IN_ROOM",
				message: "You already have a room. Return to it before joining another.",
				roomId: room.id,
			});
			return true;
		}
		return false;
	}

	async function handleRoomEntry(io, socket, payload, acknowledge, enter, acquireMembership, saveMatch) {
		if (rejectExistingRoom(socket, acknowledge)) return;
		const { userId } = socket.data;
		let membership;
		try {
			membership = await acquireMembership(userId, () => {
				const room = getRoomByUserId(userId);
				const member = room && roomMembers(room).find((entry) => entry.userId === userId);
				if (!member || member.membership !== membership) return;
				const connected = io.sockets.get(member.socketId);
				connected?.leave(room.id);
				connected?.join("lobby");
				const departure = removeRoomMember(io, room.id, member.socketId, userId, member.username, { saveMatch });
				if (connected) notifyExpired(connected, room, member, departure);
			});
		} catch {
			// Preserve the room error response when the membership store is unavailable.
		}
		if (!membership?.isActive() || !socket.connected) {
			void membership?.release();
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "ROOM_MEMBERSHIP_UNAVAILABLE",
				message: "Could not reserve a room place. If you have an existing room, return to it before joining another.",
			});
		}

		const { displayName, avatarId } = membership.user;
		Object.assign(socket.data, { displayName, username: displayName, avatarId });
		let result;
		try {
			const entered = enter(io, socket, payload, (response) => { result = response; });
			if (entered) await entered;
		} catch (error) {
			logSocketEvent("room:entry_failed", { userId, outcome: "failed", reason: error.name });
			result = { ok: false, code: "ROOM_ENTRY_FAILED", message: "Could not enter the room." };
		} finally {
			const room = getRoomBySocketId(socket.id);
			const member = room && roomMembers(room).find((entry) => entry.userId === userId);
			if (member) member.membership = membership;
			else await membership.release();
		}
		if (result) {
			if (result.ok && enter === handleRoomCreate) {
				try {
					await membership.recordRoomCreation?.();
				} catch (error) {
					logSocketEvent("room:avatar_unlock_failed", { userId, outcome: "failed", reason: error.name });
				}
			}
			const { ok, ...response } = result;
			reply(socket, acknowledge, ok ? RoomEvents.JOINED : RoomEvents.ERROR, response);
		}
	}

	/**
	 * @param {import("socket.io").Server} io
	 * @param {import("socket.io").Socket} socket

	 */
	function handleRoomCreate(io, socket, payload, acknowledge) {
		if (rejectExistingRoom(socket, acknowledge)) return;
		const settings = parseRoomSettings(payload ?? {});
		if (!settings) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "INVALID_PAYLOAD", message: "Invalid room settings" });
		}
		const { name } = settings;
		const { userId, username, avatarId } = socket.data;

		if (typeof name !== "string" || !name.trim()) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "INVALID_PAYLOAD",
				message: "name is required",
			});
		}

		const room = createRoom(socket.id, userId, username, {
			...settings,
			name: name.trim(),
		}, avatarId);

		if (!room) return;
		socket.leave("lobby");
		socket.join(room.id);
		publishChatEntry(io, room, socket.data, { kind: "join" });

		socket.emit(RoomEvents.SESSION, toRoomInfo(room));
		reply(socket, acknowledge, RoomEvents.JOINED, { roomDetail: toRoomDetail(room) });
		io.to("lobby").emit(LobbyEvents.ROOM_ADDED, toRoomInfo(room));
		publishActiveUsers(io);

		logSocketEvent(RoomEvents.CREATE, { roomId: room.id, userId });
	}

	function roomJoinError(room, { password, inviteToken } = {}) {
		if (inviteToken !== undefined && (!room || inviteToken !== room.inviteToken)) {
			return { code: "INVALID_INVITE", message: "This invite link is invalid or the room has closed." };
		}
		if (!room) {
			return { code: "ROOM_NOT_FOUND", message: "Room not found" };
		}
		if (room.status !== "waiting" && !room.allowSpectators) {
			return { code: "GAME_IN_PROGRESS", message: "Game already started" };
		}
		if (room.players.length >= room.maxPlayers && !room.allowSpectators) {
			return { code: "ROOM_FULL", message: "Room is full" };
		}
		if (inviteToken === undefined && room.isPrivate && room.password !== (password ?? null)) {
			return { code: "WRONG_PASSWORD", message: "Incorrect password" };
		}
	}

	function validateRoomJoin(payload, friendAdmission) {
		const room = getRoom(payload?.roomId);
		return friendAdmission ? friendAdmission.validate(room) : roomJoinError(room, payload ?? {});
	}

	/**
	 * @param {import("socket.io").Server} io
	 * @param {import("socket.io").Socket} socket
	 */
	function handleRoomJoin(io, socket, payload, acknowledge, friendAdmission) {
		if (rejectExistingRoom(socket, acknowledge)) return;
		const { roomId } = payload ?? {};
		const { userId, username, avatarId } = socket.data;
		const room = getRoom(roomId);
		const error = validateRoomJoin(payload, friendAdmission);
		if (error) return reply(socket, acknowledge, RoomEvents.ERROR, error);

		const join = roomHasSeat(room) ? addPlayer : addSpectator;
		const result = join(roomId, socket.id, userId, username, avatarId);
		if (!result) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "JOIN_FAILED",
				message: "Could not join room",
			});
		}
		room.kickedPlayers.delete(userId);
		if (join === addPlayer) closeRoomVote(io, room);

		socket.leave("lobby");
		socket.join(roomId);
		publishChatEntry(io, room, socket.data, join === addSpectator
			? { kind: "join", role: "spectator" }
			: { kind: "join" });

		const joined = { roomDetail: toRoomDetail(room) };
		socket.emit(RoomEvents.SESSION, toRoomInfo(room));
		socket.to(roomId).emit(RoomEvents.JOINED, joined);
		reply(socket, acknowledge, RoomEvents.JOINED, joined);
		onRoomJoin?.(socket, room);
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
		publishActiveUsers(io);

		logSocketEvent(RoomEvents.JOIN, { roomId, userId });
	}

	async function handleRoomLeave(io, socket, payload, acknowledge, saveMatch) {
		const { roomId } = payload ?? {};
		const { userId, username } = socket.data;
		const currentRoom = getRoomBySocketId(socket.id);
		if (!currentRoom || currentRoom.id !== roomId) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "NOT_IN_ROOM",
				message: "This connection is not in the requested room",
			});
		}

		socket.leave(roomId);
		socket.join("lobby");
		const departure = removeRoomMember(io, roomId, socket.id, userId, username, { saveMatch });
		await departure?.release;
		reply(socket, acknowledge, RoomEvents.LEFT, { roomId, finalStandings: departure?.finalStandings });
	}

	function removeRoomMember(io, roomId, socketId, userId, username, { recordDeparture = true, kicked = false, saveMatch } = {}) {
		const currentRoom = getRoom(roomId);
		const member = currentRoom && roomMembers(currentRoom).find((entry) => entry.socketId === socketId);
		if (member && currentRoom.players.includes(member)) closeRoomVote(io, currentRoom);
		const { room, deleted, wasPlayer } = removePlayer(roomId, socketId);
		if (!room) return;
		publishActiveUsers(io);
		io.to(socketId).emit(RoomEvents.SESSION, null);
		const release = member?.membership?.release();
		cancelDisconnect(userId, roomId, socketId);
		const departure = handleGameDeparture(room, { deleted, wasPlayer, kicked, userId, username, member, saveMatch });
		const finalStandings = departure?.finalStandings;
		if (deleted) {
			io.to("lobby").emit(LobbyEvents.ROOM_REMOVED, roomId);
			return { release, finalStandings };
		}

		if (recordDeparture) publishChatEntry(io, room, { userId, username }, { kind: kicked ? "kicked" : "leave" });
		departure?.notify(io);
		io.to(roomId).emit(RoomEvents.LEFT, {
			roomId,
			...(kicked && { kicked }),
			roomDetail: toRoomDetail(room),
		});
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
		return { release, finalStandings };
	}

	function removeAccountFromRooms(io, userId, saveMatch) {
		for (const room of getAllRooms()) {
			room.kickedPlayers.delete(userId);
			removeAccountChat(room, userId);
			const member = roomMembers(room).find((entry) => entry.userId === userId);
			if (member) removeRoomMember(io, room.id, member.socketId, userId, member.username, { recordDeparture: false, saveMatch });
		}
	}

	/**
	 * @param {import("socket.io").Server} io
	 * @param {import("socket.io").Socket} socket

	 */
	function handleRoomUpdate(io, socket, payload, response) {
		const acknowledge = acknowledgeUpdates ? response : undefined;
		const { roomId } = payload ?? {};
		const { userId } = socket.data;

		const room = getRoom(roomId);
		if (!room) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "ROOM_NOT_FOUND",
				message: "Room not found",
			});
		}
		if (room.hostUserId !== userId || room.hostSocketId !== socket.id) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "NOT_HOST",
				message: "Only the host can update room settings",
			});
		}
		if (room.status !== "waiting") {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "GAME_IN_PROGRESS",
				message: "Cannot change settings while a game is in progress",
			});
		}
		const settings = parseRoomSettings(payload ?? {}, room);
		if (!settings || (settings.name !== undefined && typeof settings.name !== "string")) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "INVALID_PAYLOAD", message: "Invalid room settings" });
		}
		const { name, maxPlayers, allowSpectators, confirmRemoveSpectators } = settings;

		if (maxPlayers !== undefined && maxPlayers < room.players.length) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "MAX_PLAYERS_TOO_LOW",
				message: `maxPlayers cannot be less than the current player count (${room.players.length})`,
			});
		}

		if (allowSpectators === false && room.spectators.length) {
			if (room.spectators.some((member) => member.userId === userId)) {
				return reply(socket, acknowledge, RoomEvents.ERROR, { code: "HOST_MUST_PLAY", message: "Switch to Play before disabling spectators." });
			}
			if (confirmRemoveSpectators !== true) {
				return reply(socket, acknowledge, RoomEvents.ERROR, { code: "CONFIRM_REMOVE_SPECTATORS", message: "Confirm removal of all spectators." });
			}
			const removedSpectators = room.spectators;
			for (const spectator of removedSpectators) {
				cancelDisconnect(spectator.userId, roomId, spectator.socketId);
				const guest = io.sockets.get(spectator.socketId);
				if (guest) {
					guest.leave(roomId);
					guest.join("lobby");
					guest.emit(RoomEvents.SPECTATING_DISABLED, { roomId });
				}
			}
			room.spectators = [];
			publishActiveUsers(io);
			for (const spectator of removedSpectators) {
				void spectator.membership?.release();
				publishChatEntry(io, room, spectator, { kind: "leave" });
			}
		}

		const clampedMaxPlayers =
			maxPlayers !== undefined
				? Math.min(Math.max(Number(maxPlayers), minPlayers), playerLimit)
				: undefined;

		const previousRoom = { ...room };
		updateRoom(roomId, {
			...settings,
			name: name?.trim(),
			maxPlayers: clampedMaxPlayers,
		});

		const settingsChanged = Object.keys(room).some((key) => room[key] !== previousRoom[key]);
		io.to(roomId).emit(RoomEvents.UPDATED, {
			roomDetail: toRoomDetail(room),
			...(settingsChanged && { settingsChanged }),
		});
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));

		logSocketEvent(RoomEvents.UPDATE, { roomId, userId });
		if (typeof acknowledge === "function") acknowledge({ ok: true });
	}

	function handleRoomShuffleSeats(io, socket, payload, acknowledge) {
		const { roomId } = payload ?? {};
		const { userId } = socket.data;
		if (typeof roomId !== "string") {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "INVALID_PAYLOAD", message: "A room ID is required." });
		}
		const room = getRoomBySocketId(socket.id);
		if (!room || room.id !== roomId) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "NOT_IN_ROOM", message: "Room membership changed." });
		}
		if (room.hostUserId !== userId || room.hostSocketId !== socket.id) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "NOT_HOST", message: "Only the host can shuffle seats." });
		}
		if (!store.supportsSeatOrder || room.status !== "waiting" || room.players.length < 2) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "SHUFFLE_SEATS_UNAVAILABLE", message: "Seat shuffling is available in waiting rooms with at least two seated players.",
			});
		}

		const previousSeats = room.players;
		let seats;
		do {
			seats = matchSeats(previousSeats, "random");
		} while (seats.every((player, index) => player === previousSeats[index]));
		room.players = seats;
		io.to(roomId).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room), seatsShuffled: true });
		logSocketEvent(RoomEvents.SHUFFLE_SEATS, { roomId, userId });
		if (typeof acknowledge === "function") acknowledge({ ok: true });
	}

	function handleTransferHost(io, socket, payload, acknowledge) {
		const { roomId, targetUserId } = payload ?? {};
		const { userId } = socket.data;
		const room = getRoomBySocketId(socket.id);
		if (!room || room.id !== roomId || room.hostUserId !== userId || room.hostSocketId !== socket.id) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "NOT_HOST", message: "Only the current room host can transfer ownership.",
			});
		}

		const successor = roomMembers(room).find((member) => member.userId === targetUserId);
		if (!successor?.isConnected || successor.userId === userId) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "TARGET_UNAVAILABLE", message: "Choose another connected member of this room.",
			});
		}

		const formerHost = room.players.find((member) => member.userId === userId);
		if (formerHost) formerHost.isReady = false;
		assignHost(room, successor);
		io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
		logSocketEvent(RoomEvents.TRANSFER_HOST, { roomId, userId, targetUserId });
		if (typeof acknowledge === "function") acknowledge({ ok: true });
	}

	/**
	 * @param {import("socket.io").Server} io
	 * @param {import("socket.io").Socket} socket
	 */
	function handleRoomReady(io, socket, payload, acknowledge) {
		const { userId } = socket.data;
		const room = getRoomBySocketId(socket.id);
		if (payload !== undefined && (typeof payload?.roomId !== "string" || typeof payload?.isReady !== "boolean")) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "INVALID_PAYLOAD", message: "Invalid readiness request" });
		}
		if (!room) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "ROOM_NOT_FOUND",
				message: "Room not found",
			});
		}
		if (payload && payload.roomId !== room.id) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "NOT_IN_ROOM", message: "Room membership changed" });
		}

		if (room.status !== "waiting" || !canToggleReady(room, userId)) {
			return acknowledge?.({ ok: false, code: "READY_UNAVAILABLE" });
		}
		const player = room.players.find((member) => member.socketId === socket.id && member.userId === userId);
		if (!player) {
			return reply(socket, acknowledge, RoomEvents.ERROR, {
				code: "PLAYER_NOT_FOUND",
				message: "Player not found in room",
			});
		}
		if (payload && payload.isReady === player.isReady) return acknowledge?.({ ok: true });

		togglePlayerReady(room.id, userId);
		publishChatEntry(io, room, player, { kind: "ready", isReady: player.isReady });
		io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));

		logSocketEvent(RoomEvents.READY, { roomId: room.id, userId });
		acknowledge?.({ ok: true });
	}

	function handleRoomRole(io, socket, payload, response) {
		const acknowledge = acknowledgeRoles && typeof response === "function" ? response : undefined;
		const room = getRoomBySocketId(socket.id);
		if (!room || room.id !== payload?.roomId || room.status !== "waiting") {
			return acknowledge?.({ ok: false, code: "NOT_IN_ROOM" });
		}
		const { role } = payload;
		if (role !== "player" && role !== "spectator") return acknowledge?.({ ok: false, code: "INVALID_PAYLOAD" });
		const from = role === "player" ? room.spectators : room.players;
		const index = from.findIndex((member) => member.socketId === socket.id);
		if (index === -1) return acknowledge?.({ ok: true });
		if (role === "player" && room.players.length >= room.maxPlayers) {
			return reply(socket, acknowledge, RoomEvents.ERROR, { code: "ROOM_FULL", message: "No player seats are available." });
		}
		if (role === "spectator" && !room.allowSpectators) return acknowledge?.({ ok: false, code: "SPECTATING_DISABLED" });
		closeRoomVote(io, room);
		const [member] = from.splice(index, 1);
		if (role === "player") {
			room.players.push({ ...member, viewedPlayerId: undefined, isReady: store.hostReadyByDefault && room.hostUserId === member.userId });
		} else {
			room.spectators.push({ ...member, isReady: undefined });
		}
		publishChatEntry(io, room, member, { kind: "role", role });
		io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
		io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
		acknowledge?.({ ok: true });
	}

	return {
		handleRoomEntry, handleRoomCreate, handleRoomJoin, handleRoomLeave, validateRoomJoin, getActiveUserCount,
		handleRoomUpdate, handleRoomShuffleSeats, handleTransferHost, handleRoomReady, handleRoomRole, removeRoomMember, removeAccountFromRooms,
	};
}
