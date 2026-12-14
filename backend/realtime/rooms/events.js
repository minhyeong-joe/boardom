// ─── Lobby Events ──────────────────────────────────────────────────────────

/** @readonly */
export const LobbyEvents = Object.freeze({
	/** client -> server | payload: none       | Request the current room list on lobby mount */
	GET_ROOMS: "lobby:rooms",
	/** server -> client | payload: RoomInfo[] | Full room list, sent in response to GET_ROOMS */
	ROOMS: "lobby:rooms",
	/** server -> client | payload: RoomInfo   | Broadcast when a new room is created */
	ROOM_ADDED: "lobby:room-added",
	/** server -> client | payload: RoomInfo   | Broadcast when a room's player count or settings change */
	ROOM_UPDATED: "lobby:room-updated",
	/** server -> client | payload: string (roomId) | Broadcast when a room is removed */
	ROOM_REMOVED: "lobby:room-removed",
	/** Client sends true to subscribe or false to unsubscribe. Server sends the active room member count. */
	ACTIVE_USERS: "lobby:active-users",
});

// ─── Room Events ───────────────────────────────────────────────────────────

export const ChatEvents = Object.freeze({
	HISTORY: "chat:history",
	SEND: "chat:send",
	ENTRY: "chat:entry",
});

/** @readonly */
export const RoomEvents = Object.freeze({
	VOTE_START: "room:vote-start",
	VOTE_CAST: "room:vote-cast",
	VOTE_STATE: "room:vote-state",
	END_EARLY_VOTE_STARTED: "room:end-early-vote-started",
	KICKED: "room:kicked",
	/** client -> server | payload: RoomCreatePayload  | Create a new room */
	CREATE: "room:create",
	/** client -> server | payload: RoomJoinPayload    | Join an existing room */
	JOIN: "room:join",
	/** client -> server | payload: RoomLeavePayload   | Leave the current room */
	LEAVE: "room:leave",
	/** client -> server | payload: RoomUpdatePayload  | Update room settings (host only, waiting status only) */
	UPDATE: "room:update",
	/** Client sends { roomId } to shuffle seated players in a waiting room (host only). */
	SHUFFLE_SEATS: "room:shuffle-seats",
	/** Client sends { roomId, targetUserId } to transfer host privileges to another room member. */
	TRANSFER_HOST: "room:transfer-host",
	SET_ROLE: "room:set-role",
	/** client -> server | payload: { roomId, isIdle } | Set away presence for this room connection */
	SET_IDLE: "room:set-idle",
	SPECTATING_DISABLED: "room:spectating-disabled",
	/** client -> server | payload: none               | Player is ready */
	READY: "room:ready",
	/** server -> client | payload: RoomJoinedPayload  | Sent to all room sockets when any player joins */
	JOINED: "room:joined",
	/** server -> client | payload: RoomLeftPayload    | Sent to leaving socket (no roomDetail) and remaining sockets (with roomDetail) */
	LEFT: "room:left",
	/** server -> client | payload: RoomUpdatedPayload | Broadcast to all room sockets when room details change */
	UPDATED: "room:updated",
	/** server -> client | payload: RoomErrorPayload   | Sent to the requesting socket only on error */
	ERROR: "room:error",
	/** server -> client | payload: { userId, username } | Player lost connection; 60s grace period started */
	PLAYER_RECONNECTING: "room:player-reconnecting",
	/** client -> server | payload: { roomId } | Transfer this account’s place in the room to this connection */
	RESUME: "room:resume",
	MEMBERSHIP: "room:membership",
	/** Request the current connection's room, or restore a disconnected room by ID. The response is RoomInfo or null. */
	SESSION: "room:session",
	REPLACED: "room:replaced",
});
