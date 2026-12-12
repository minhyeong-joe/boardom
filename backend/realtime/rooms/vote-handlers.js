import { MIN_PLAYERS_FOR_KICK_VOTE } from "../../../shared/room-votes.mjs";
import { RoomEvents } from "./events.js";
import { closeRoomVote, getRoomVote, openRoomVote, sendRoomVote } from "./votes.js";

export function createRoomVoteHandlers(store, { removeRoomMember }, {
	getGame = () => undefined, discardGame, canVote = () => true,
} = {}) {
	const { getRoomBySocketId } = store;
	function validateVoteRequest(payload, acknowledge) {
		// With no payload, Socket.IO passes the acknowledgement as the first argument.
		const reply = acknowledge ?? payload;
		if (typeof reply !== "function") return;
		if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
			reply({ ok: false, code: "INVALID_PAYLOAD" });
			return;
		}
		return reply;
	}

	function votingRoom(socket, roomId) {
		const room = getRoomBySocketId(socket.id);
		if (room && room.id === roomId && room.players.some((player) => player.socketId === socket.id)) return room;
	}

	function handleVoteStart(io, socket, payload, acknowledge) {
		const reply = validateVoteRequest(payload, acknowledge);
		if (!reply) return;
		const room = votingRoom(socket, payload.roomId);
		if (!room || !canVote(room, socket.data.userId)) return reply({ ok: false, code: "UNAVAILABLE" });
		const activeVote = getRoomVote(room);
		if (activeVote) {
			if (activeVote.deadline <= Date.now()) {
				closeRoomVote(io, room, "expired");
			} else {
				const code = activeVote.eligible.has(socket.data.userId) ? "VOTE_ACTIVE" : "UNAVAILABLE";
				return reply({ ok: false, code });
			}
		}

		const { kind, targetUserId } = payload;
		const game = getGame(room.id);
		if (game?.phase === "finished") return reply({ ok: false, code: "UNAVAILABLE" });
		let target;
		if (kind === "kick") {
			if (room.status === "in-progress" || room.players.length < MIN_PLAYERS_FOR_KICK_VOTE) {
				return reply({ ok: false, code: "UNAVAILABLE" });
			}
			target = room.players.find((player) => player.userId === targetUserId && player.socketId !== socket.id);
			if (!target) return reply({ ok: false, code: "UNAVAILABLE" });
		} else if (kind !== "end-early" || !game || room.status !== "in-progress") {
			return reply({ ok: false, code: "UNAVAILABLE" });
		}

		openRoomVote(io, room, { kind, target, initiatorId: socket.data.userId, canVote });
		if (kind === "end-early" && getRoomVote(room).eligible.size === 1) {
			closeRoomVote(io, room, "passed");
			discardGame(io, room);
		}
		reply({ ok: true });
	}

	function handleVoteCast(io, socket, payload, acknowledge) {
		const reply = validateVoteRequest(payload, acknowledge);
		if (!reply) return;
		const room = votingRoom(socket, payload.roomId);
		const vote = room && getRoomVote(room);
		const { userId } = socket.data;
		if (!vote || !canVote(room, userId) || vote.id !== payload.voteId || !vote.eligible.has(userId) ||
			vote.yes.has(userId) || typeof payload.yes !== "boolean") {
			return reply({ ok: false, code: "UNAVAILABLE" });
		}
		if (vote.kind === "kick" && room.status === "in-progress") {
			closeRoomVote(io, room);
			return reply({ ok: false, code: "UNAVAILABLE" });
		}
		if (vote.deadline <= Date.now()) {
			closeRoomVote(io, room, "expired");
			return reply({ ok: false, code: "UNAVAILABLE" });
		}
		if (!payload.yes) {
			closeRoomVote(io, room, "rejected");
		} else {
			vote.yes.add(userId);
			if (vote.yes.size === vote.eligible.size) {
				closeRoomVote(io, room, "passed");
				if (vote.kind === "kick") kickPlayer(io, room, vote.target);
				else discardGame(io, room);
			} else {
				sendRoomVote(io, room, room.players.find((player) => player.userId === userId));
			}
		}
		reply({ ok: true });
	}

	function kickPlayer(io, room, target) {
		const socket = io.sockets.get(target.socketId);
		room.kickedPlayers.add(target.userId);
		socket?.leave(room.id);
		socket?.join("lobby");
		removeRoomMember(io, room.id, target.socketId, target.userId, target.username, { kicked: true });
		socket?.emit(RoomEvents.KICKED, { roomId: room.id });
	}

	return { handleVoteStart, handleVoteCast };
}
