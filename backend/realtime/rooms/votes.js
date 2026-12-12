import { randomUUID } from "node:crypto";
import { RoomEvents } from "./events.js";
import { publishChatEntry } from "./chat.js";

const VOTE_DURATION_MS = 30_000;
const votes = new WeakMap();

export function getRoomVote(room) {
	return votes.get(room);
}

export function sendRoomVote(io, room, player) {
	const vote = getRoomVote(room);
	if (!vote?.eligible.has(player.userId)) return;
	io.to(player.socketId).emit(RoomEvents.VOTE_STATE, {
		roomId: room.id,
		vote: {
			id: vote.id,
			kind: vote.kind,
			targetName: vote.target?.username,
			remainingMs: Math.max(0, vote.deadline - Date.now()),
			hasVoted: vote.yes.has(player.userId),
		},
	});
}

export function closeRoomVote(io, room, outcome = "cancelled") {
	const vote = getRoomVote(room);
	if (!vote) return;
	votes.delete(room);
	clearTimeout(vote.timer);
	for (const player of room.players) {
		if (vote.eligible.has(player.userId)) {
			io.to(player.socketId).emit(RoomEvents.VOTE_STATE, { roomId: room.id, vote: null });
		}
	}
	if (vote.kind === "end-early") publishChatEntry(io, room, null, { kind: "end-early-vote", outcome });
}

export function openRoomVote(io, room, { kind, target, initiatorId, canVote = () => true }) {
	const voters = room.players.filter((player) => player !== target && canVote(room, player.userId));
	const vote = {
		id: randomUUID(),
		kind,
		target,
		eligible: new Set(voters.map(({ userId }) => userId)),
		yes: new Set([initiatorId]),
		deadline: Date.now() + VOTE_DURATION_MS,
		timer: setTimeout(() => closeRoomVote(io, room, "expired"), VOTE_DURATION_MS),
	};
	vote.timer.unref();
	votes.set(room, vote);
	for (const player of voters) sendRoomVote(io, room, player);
	if (kind === "end-early") io.to(room.id).emit(RoomEvents.END_EARLY_VOTE_STARTED, { roomId: room.id });
}
