import { randomUUID } from "node:crypto";
import { DEFAULT_ROOM_SEAT_ORDER, ROOM_SEAT_ORDERS } from "../../../shared/room-seats.mjs";
import { roomMemberIdentity } from "../room-member.js";
import { RECONNECT_GRACE_MS } from "./sessions.js";

export function roomMembers(room) {
	return [...room.players, ...room.spectators];
}

export function toRoomMember({ userId, username, avatarId, isIdle }) {
	return {
		...roomMemberIdentity({ userId, displayName: username, avatarId }),
		username,
		...(isIdle && { isIdle: true }),
	};
}

export function createRoomStore({
	firstPlayerModes = ["rotating", "randomized"],
	defaultFirstPlayerMode = "rotating",
	supportsSeatOrder = false,
	minPlayers = 2,
	maxPlayers: playerLimit = 4,
	defaultMaxPlayers = 4,
	gameSettings = () => ({}),
	describeSettings = () => ({}),
	detailSettings = () => ({}),
	playerDetails = () => ({}),
	hostReadyByDefault = true,
} = {}) {
	/** @type {Map<string, object>} */
	const rooms = new Map();

	/**
	 * @param {string} hostSocketId
	 * @param {string} userId
	 * @param {string} username
	 * @param {string} [avatarId]
	 */
	function createRoom(
		hostSocketId,
		userId,
		username,
		settings,
		avatarId,
	) {
		if (getRoomByUserId(userId)) return null;
		const { name, firstPlayerMode, seatOrder, isPrivate, password, maxPlayers, allowSpectators } = settings;
		const id = randomUUID();
		const room = {
			id,
			inviteToken: randomUUID(),
			accessRevision: 0,
			name,
			hostSocketId,
			hostUserId: userId,
			hostUsername: username,
			...gameSettings(settings),
			firstPlayerMode: firstPlayerModes.includes(firstPlayerMode) ? firstPlayerMode : defaultFirstPlayerMode,
			...(supportsSeatOrder && { seatOrder: ROOM_SEAT_ORDERS.includes(seatOrder) ? seatOrder : DEFAULT_ROOM_SEAT_ORDER }),
			isPrivate: isPrivate ?? false,
			password: password ?? null,
			maxPlayers: Math.min(Math.max(Number(maxPlayers) || defaultMaxPlayers, minPlayers), playerLimit),
			status: "waiting",
			allowSpectators: allowSpectators === true,
			chatEntries: [],
			nextChatEntryId: 1,
			chatRateLimits: new Map(),
			kickedPlayers: new Set(),
			spectators: [],
			players: [
				{
					socketId: hostSocketId,
					visitId: randomUUID(),
					userId,
					username,
					avatarId,
					isConnected: true,
					isReady: hostReadyByDefault,
					chatStartIndex: 0,
				},
			],
		};
		rooms.set(id, room);
		return room;
	}

	/** @param {string} roomId */
	function getRoom(roomId) {
		return rooms.get(roomId);
	}

	/** @returns {object[]} */
	function getAllRooms() {
		return [...rooms.values()];
	}

	function addSpectator(roomId, socketId, userId, username, avatarId) {
		const room = rooms.get(roomId);
		if (!room?.allowSpectators || getRoomByUserId(userId)) return null;
		room.spectators.push({ socketId, visitId: randomUUID(), userId, username, avatarId, isConnected: true, chatStartIndex: room.chatEntries.length });
		return { room };
	}

	/**
	 * @param {string} roomId
	 * @param {string} socketId
	 * @param {string} userId
	 * @param {string} username
	 * @param {string} [avatarId]
	 * @returns {{ room: object } | null}
	 */
	function addPlayer(roomId, socketId, userId, username, avatarId) {
		const room = rooms.get(roomId);
		if (!room) return null;
		if (room.players.length >= room.maxPlayers) return null;
		if (room.status !== "waiting") return null;
		if (getRoomByUserId(userId)) return null;

		room.players.push({
			socketId,
			visitId: randomUUID(),
			userId,
			username,
			avatarId,
			isConnected: true,
			isReady: false,
			chatStartIndex: room.chatEntries.length,
		});
		return { room };
	}

	/**
	 * Removes a member and closes the room if it becomes empty.
	 * If the host left, prioritize a seated player as the successor.
	 * @param {string} roomId
	 * @param {string} socketId
	 * @returns {{ room: object, deleted: boolean }}
	 */
	function removePlayer(roomId, socketId) {
		const room = rooms.get(roomId);
		if (!room || !roomMembers(room).some((member) => member.socketId === socketId)) {
			return { room: null, deleted: false };
		}

		const wasPlayer = room.players.some((player) => player.socketId === socketId);
		room.players = room.players.filter((p) => p.socketId !== socketId);
		room.spectators = room.spectators.filter((p) => p.socketId !== socketId);

		if (roomMembers(room).length === 0) {
			rooms.delete(roomId);
			return { room, deleted: true };
		}

		// Promote first remaining player to host if host left
		if (room.hostSocketId === socketId) assignHost(room, room.players[0] ?? room.spectators[0]);

		return { room, deleted: false, wasPlayer };
	}

	function assignHost(room, successor) {
		room.hostSocketId = successor.socketId;
		room.hostUserId = successor.userId;
		room.hostUsername = successor.username;
		if (hostReadyByDefault && room.players.includes(successor)) successor.isReady = true;
	}

	/**
	 * Updates room settings. Applies only the fields that are explicitly provided.
	 * Validation (host check, game status, maxPlayers bounds) is the caller's responsibility.
	 * @param {string} roomId
	 * @returns {object|null}
	 */
	function updateRoom(
		roomId,
		settings,
	) {
		const room = rooms.get(roomId);
		if (!room) return null;
		const { name, firstPlayerMode, seatOrder, isPrivate, maxPlayers, password, allowSpectators } = settings;
		if ((isPrivate !== undefined && isPrivate !== room.isPrivate) ||
			(password !== undefined && (password ?? null) !== room.password)) room.accessRevision++;

		if (typeof allowSpectators === "boolean") room.allowSpectators = allowSpectators;
		if (name !== undefined) room.name = name;
		Object.assign(room, gameSettings(settings, room));
		if (firstPlayerModes.includes(firstPlayerMode)) {
			room.firstPlayerMode = firstPlayerMode;
		}
		if (supportsSeatOrder && ROOM_SEAT_ORDERS.includes(seatOrder)) room.seatOrder = seatOrder;
		if (isPrivate !== undefined) room.isPrivate = isPrivate;
		if (maxPlayers !== undefined) room.maxPlayers = maxPlayers;
		if (password !== undefined) room.password = password ?? null;

		return room;
	}

	/** @param {string} socketId */
	function getRoomBySocketId(socketId) {
		for (const room of rooms.values()) {
			if (roomMembers(room).some((p) => p.socketId === socketId)) return room;
		}
		return null;
	}

	/**
	 * Converts internal room to the RoomInfo shape shared with the client (lobby use).
	 * @param {object} room
	 * @returns {object}
	 */
	function toRoomInfo(room) {
		return {
			id: room.id,
			name: room.name,
			hostUserId: room.hostUserId,
			hostUsername: room.hostUsername,
			...describeSettings(room),
			firstPlayerMode: room.firstPlayerMode ?? defaultFirstPlayerMode,
			...(supportsSeatOrder && { seatOrder: room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER }),
			isPrivate: room.isPrivate,
			maxPlayers: room.maxPlayers,
			currentPlayers: room.players.length,
			allowSpectators: room.allowSpectators,
			currentSpectators: room.spectators.length,
			status: room.status,
		};
	}

	/**
	 * Converts internal room to the full RoomDetail shape (includes player list).
	 * @param {object} room
	 * @returns {object}
	 */
	function toRoomDetail(room) {
		return {
			...toRoomInfo(room),
			inviteToken: room.inviteToken,
			reconnectGraceMs: RECONNECT_GRACE_MS,
			...detailSettings(room),
			spectators: room.spectators.map(toRoomMember),
			players: room.players.map((member) => ({
				...toRoomMember(member),
				isConnected: member.isConnected,
				isReady: member.isReady,
				...playerDetails(member),
			})),
		};
	}


	/**
	 * Finds a room by userId (used during reconnect — socketId has changed).
	 * @param {string} userId
	 * @returns {object | null}
	 */
	function getRoomByUserId(userId) {
		for (const room of rooms.values()) {
			if (roomMembers(room).some((p) => p.userId === userId)) return room;
		}
		return null;
	}

	/**
	 * Replaces a player's socketId and marks them as connected.
	 * Called when a player reconnects within the grace period.
	 * Also updates hostSocketId if the reconnecting player is the host.
	 * @param {string} roomId
	 * @param {string} userId
	 * @param {string} newSocketId
	 * @returns {boolean} true if the player was found and updated
	 */
	function updatePlayerSocketId(roomId, userId, newSocketId, profile) {
		const room = rooms.get(roomId);
		if (!room) return false;
		const player = roomMembers(room).find((p) => p.userId === userId);
		if (!player) return false;
		player.socketId = newSocketId;
		player.isConnected = true;
		player.isIdle = false;
		if (profile) {
			player.username = profile.username;
			player.avatarId = profile.avatarId;
		}
		if (room.hostUserId === userId) {
			room.hostSocketId = newSocketId;
			room.hostUsername = player.username;
		}
		return true;
	}

	/**
	 * Sets the isConnected flag for a player in a room.
	 * Called on disconnect (false) before starting the grace-period timer.
	 * @param {string} roomId
	 * @param {string} userId
	 * @param {boolean} isConnected
	 * @returns {boolean} true if the player was found
	 */
	function setPlayerConnected(roomId, userId, isConnected) {
		const room = rooms.get(roomId);
		if (!room) return false;
		const player = roomMembers(room).find((p) => p.userId === userId);
		if (!player) return false;
		player.isConnected = isConnected;
		if (!isConnected) player.isIdle = false;
		return true;
	}

	/**
	 * toggle isReady flag for a player in a room.
	 * @param {string} roomId
	 * @param {string} userId
	 * @returns {boolean} true if the player was found
	 */
	function togglePlayerReady(roomId, userId) {
		const room = rooms.get(roomId);
		if (!room) return false;
		const player = room.players.find((p) => p.userId === userId);
		if (!player) return false;
		player.isReady = !player.isReady;
		return true;
	}

	return {
		createRoom, getRoom, getAllRooms, addSpectator, addPlayer, removePlayer,
		updateRoom, getRoomBySocketId, toRoomInfo, toRoomDetail, getRoomByUserId,
		updatePlayerSocketId, setPlayerConnected, togglePlayerReady, assignHost, hostReadyByDefault, supportsSeatOrder,
	};
}
