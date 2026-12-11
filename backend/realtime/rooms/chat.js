import { ChatEvents } from "./events.js";
import { roomMembers } from "./store.js";

export function publishChatEntry(io, room, member, activity) {
	const entry = appendChatEntry(room, member, activity);
	io.to(room.id).emit(ChatEvents.ENTRY, { roomId: room.id, entry });
}

export function appendChatEntry(chat, member, activity) {
	const entry = {
		...activity,
		id: chat.nextChatEntryId++,
		...(member && { userId: member.userId, username: member.username }),
		createdAt: Date.now(),
	};
	chat.chatEntries.push(entry);
	return entry;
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

const MAX_MESSAGE_LENGTH = 500;
const BURST_LIMIT = 10;
const BURST_WINDOW_MS = 2_000;
const COOLDOWN_MS = 10_000;

export function handleChatHistory(room, socket, acknowledge) {
	const member = room && roomMembers(room).find(({ socketId }) => socketId === socket.id);
	if (!member) return acknowledge({ ok: false, code: "NOT_IN_ROOM" });
	acknowledge(chatHistory(room, member.userId, member.chatStartIndex));
}

export function chatHistory(chat, userId, startIndex = 0) {
	const blockedUntil = chat.chatRateLimits.get(userId)?.blockedUntil ?? 0;
	return {
		ok: true,
		entries: chat.chatEntries.slice(startIndex),
		retryAfterMs: Math.max(0, blockedUntil - Date.now()),
	};
}

export function handleChatSend(room, io, socket, payload, acknowledge, canSendRoomChat) {
	if (typeof acknowledge !== "function") return;
	if (!room || room.id !== payload?.roomId) {
		return acknowledge({ ok: false, code: "NOT_IN_ROOM" });
	}
	const member = roomMembers(room).find(({ socketId }) => socketId === socket.id);
	if (!member) return acknowledge({ ok: false, code: "NOT_IN_ROOM" });
	if (canSendRoomChat && !canSendRoomChat(room, member)) {
		return acknowledge({ ok: false, code: "CHAT_READ_ONLY" });
	}
	acknowledge(sendChatMessage(room, member, payload, (text) => {
		publishChatEntry(io, room, socket.data, { kind: "message", text });
	}));
}

export function sendChatMessage(chat, sender, payload, publish) {
	const { requestId } = payload;
	const text = typeof payload.text === "string" ? payload.text.trim() : "";
	if (!text || text.length > MAX_MESSAGE_LENGTH || typeof requestId !== "string" || !requestId || requestId.length > 64) {
		return { ok: false, code: "INVALID_MESSAGE" };
	}

	const { userId } = sender;
	const now = Date.now();
	const limit = chat.chatRateLimits.get(userId) ?? { sentAt: [], blockedUntil: 0 };
	const retryAfterMs = () => Math.max(0, limit.blockedUntil - now);
	if (sender.lastChatRequestId === requestId) {
		return { ok: true, retryAfterMs: retryAfterMs() };
	}
	if (limit.blockedUntil > now) {
		return { ok: false, code: "RATE_LIMITED", retryAfterMs: retryAfterMs() };
	}

	limit.sentAt = limit.sentAt.filter((sentAt) => now - sentAt < BURST_WINDOW_MS);
	limit.sentAt.push(now);
	if (limit.sentAt.length >= BURST_LIMIT) limit.blockedUntil = now + COOLDOWN_MS;
	chat.chatRateLimits.set(userId, limit);
	sender.lastChatRequestId = requestId;
	publish(text);
	return { ok: true, retryAfterMs: retryAfterMs() };
}
