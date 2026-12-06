import { ChatEvents } from "../contracts.js";
import { roomMembers } from "./rooms.js";

export function publishChatEntry(io, room, member, activity) {
	const entry = {
		...activity,
		id: room.nextChatEntryId++,
		...(member && { userId: member.userId, username: member.username }),
		createdAt: Date.now(),
	};
	room.chatEntries.push(entry);
	io.to(room.id).emit(ChatEvents.ENTRY, { roomId: room.id, entry });
}

export function removeAccountChat(room, userId) {
	room.chatRateLimits.delete(userId);
	if (!room.chatEntries.some((entry) => entry.userId === userId)) return;
	const entries = [];
	const offsets = [0];
	for (const entry of room.chatEntries) {
		if (entry.userId !== userId) entries.push(entry);
		offsets.push(entries.length);
	}
	for (const member of roomMembers(room)) member.chatStartIndex = offsets[member.chatStartIndex];
	room.chatEntries = entries;
}
